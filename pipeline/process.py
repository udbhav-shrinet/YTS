#!/usr/bin/env python3
"""
YTS Autonomous Video Clipping Pipeline
Takes long-form videos (YouTube/direct MP4), transcribes with faster-whisper,
scores high-retention 30-60s hooks with Gemini Flash, renders 9:16 vertical shorts
with Hormozi-style animated ASS subtitles and EBU R128 audio normalization.
"""

import os
import sys
import json
import math
import argparse
import subprocess
import requests
from pathlib import Path

def run_cmd(cmd, check=True):
    print(f"[CMD] {' '.join(cmd) if isinstance(cmd, list) else cmd}")
    res = subprocess.run(cmd, shell=isinstance(cmd, str), capture_output=True, text=True)
    if check and res.returncode != 0:
        print(f"[ERROR] STDERR: {res.stderr}")
        raise RuntimeError(f"Command failed with code {res.returncode}: {res.stderr}")
    return res

import re
import urllib.parse
import yt_dlp

def normalize_youtube_url(url):
    decoded = urllib.parse.unquote(url)
    m = re.search(r'(?:v=|/shorts/|/embed/|youtu\.be/)([a-zA-Z0-9_-]{11})', decoded)
    if m:
        return f"https://www.youtube.com/watch?v={m.group(1)}"
    return url

def download_video(url, work_dir, cookies=None):
    print(f"[1/5] Downloading video from {url}...")
    work_dir.mkdir(parents=True, exist_ok=True)
    out_template = str(work_dir / "source.%(ext)s")
    audio_wav = work_dir / "audio.wav"

    # Non-YouTube direct video streams (e.g. MP4, Dropbox, Google Drive, Streamable)
    if not ("youtube.com" in url or "youtu.be" in url):
        print("Direct video stream detected. Fetching with FFmpeg...")
        source_direct = work_dir / "source.mp4"
        run_cmd(["ffmpeg", "-y", "-i", url, "-c", "copy", str(source_direct)])
        run_cmd([
            "ffmpeg", "-y", "-i", str(source_direct),
            "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1",
            str(audio_wav)
        ])
        return source_direct, audio_wav

    target_url = normalize_youtube_url(url)

    cookie_path = None
    if cookies and os.path.exists(cookies):
        cookie_path = cookies
    elif os.getenv("YOUTUBE_COOKIES"):
        cookie_path = str(work_dir / "cookies.txt")
        with open(cookie_path, "w") as cf:
            cf.write(os.getenv("YOUTUBE_COOKIES") or "")

    # Multi-strategy download via yt_dlp Python API for full datacenter resilience
    base_opts = {
        'outtmpl': out_template,
        'noplaylist': True,
        'merge_output_format': 'mp4',
    }
    if cookie_path:
        base_opts['cookiefile'] = cookie_path
        print(f"Applying authenticated YouTube cookies from {cookie_path}...")

    configs = [
        # Strategy 1: tv_samsung & visionos Innertube clients (zero bot checks on cloud IPs)
        {
            **base_opts,
            'format': 'bestvideo+bestaudio/best',
            'extractor_args': {
                'youtube': {
                    'player_client': ['tv_samsung', 'visionos']
                }
            }
        },
        # Strategy 2: visionos only
        {
            **base_opts,
            'format': 'bestvideo+bestaudio/best',
            'extractor_args': {
                'youtube': {
                    'player_client': ['visionos']
                }
            }
        },
        # Strategy 3: Default unconstrained format
        {
            **base_opts,
            'format': 'best',
        }
    ]

    source_video = None
    for idx, opts in enumerate(configs, 1):
        print(f"Executing download configuration {idx}/{len(configs)}...")
        try:
            with yt_dlp.YoutubeDL(opts) as ydl:
                ydl.download([target_url])
            matching = [f for f in work_dir.glob("source.*") if f.is_file() and f.stat().st_size > 10000]
            if matching:
                source_video = matching[0]
                print(f"Download configuration {idx} succeeded! File: {source_video.name} ({source_video.stat().st_size / 1024 / 1024:.2f} MB)")
                break
        except Exception as e:
            print(f"Config {idx} warning: {e}")

    if not source_video:
        raise RuntimeError("Failed to retrieve video stream across all configurations.")

    # Extract 16kHz mono audio for Whisper
    print(f"Extracting 16kHz mono audio track from {source_video.name} for Whisper...")
    run_cmd([
        "ffmpeg", "-y", "-i", str(source_video),
        "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1",
        str(audio_wav)
    ])
    return source_video, audio_wav

def transcribe_audio(audio_wav):
    print("[2/5] Transcribing audio with faster-whisper (word timestamps)...")
    from faster_whisper import WhisperModel

    # Use cpu with int8 for fast cloud runner inference
    model = WhisperModel("base.en", device="cpu", compute_type="int8")
    segments_gen, info = model.transcribe(str(audio_wav), word_timestamps=True, vad_filter=True)

    words = []
    sentences = []
    
    for seg in segments_gen:
        sentences.append({
            "start": round(seg.start, 2),
            "end": round(seg.end, 2),
            "text": seg.text.strip()
        })
        if seg.words:
            for w in seg.words:
                words.append({
                    "start": round(w.start, 2),
                    "end": round(w.end, 2),
                    "word": w.word.strip()
                })

    print(f"Transcription complete: {len(sentences)} sentences, {len(words)} words, duration: {info.duration:.1f}s")
    return {"duration": info.duration, "sentences": sentences, "words": words}

def score_hooks_gemini(transcript, gemini_key, max_clips=3):
    print("[3/5] Scoring viral narrative arcs and generating SEO pack...")
    duration = transcript["duration"]
    sentences = transcript["sentences"]

    # If duration < 30s, take the whole video
    if duration <= 60:
        return [{
            "start_time": 0.0,
            "end_time": round(duration, 2),
            "viral_score": 95,
            "hook_rationale": "Full video snippet preserved within 60s limit",
            "titles": ["Watch Until The End!", "You Need To Hear This", "The Best Part"],
            "description": "Full highlight clip. Subscribe for more daily insights! #shorts #viral",
            "tags": ["shorts", "viral", "highlights", "trending"]
        }]

    # Try Gemini Flash
    if gemini_key:
        try:
            transcript_text = "\n".join([f"[{s['start']}s - {s['end']}s]: {s['text']}" for s in sentences[:200]])
            prompt = f"""
You are a viral YouTube Shorts and TikTok retention editor.
Analyze this timestamped transcript from a {int(duration)}s video:

---
{transcript_text}
---

Find the top {max_clips} viral shorts clips.
CRITICAL RETENTION RULES:
1. Each clip MUST be between 30 and 58 seconds long.
2. Clip MUST start with a strong curiosity hook or shocking statement in the first 0-3 seconds.
3. Must resolve cleanly on a sentence ending (no mid-sentence cuts).
4. Output strict JSON matching this schema:
[
  {{
    "start_time": 12.5,
    "end_time": 47.0,
    "viral_score": 94,
    "hook_rationale": "Strong contrarian opening with actionable payoff",
    "titles": [
      "Why 99% Of People Fail At This",
      "The Uncomfortable Truth Nobody Tells You",
      "Do This If You Want Real Results"
    ],
    "description": "The exact reason most people stay stuck and the 1 shift that changes everything. Watch till the end!\\n\\n#shorts #productivity #mindset #growth",
    "tags": ["shorts", "viral", "success", "motivation", "discipline", "mindset", "tips", "hacks", "advice", "growth", "habits", "focus", "lifehacks", "trending", "youtube"]
  }}
]
"""
            models_to_try = ["gemini-2.5-flash", "gemini-1.5-flash", "gemini-flash-latest"]
            payload = {"contents": [{"parts": [{"text": prompt}]}]}
            for model_name in models_to_try:
                try:
                    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={gemini_key}"
                    resp = requests.post(url, json=payload, timeout=20)
                    if resp.status_code == 200:
                        raw_text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                        cleaned = raw_text.strip()
                        if cleaned.startswith("```json"):
                            cleaned = cleaned[7:]
                        if cleaned.startswith("```"):
                            cleaned = cleaned[3:]
                        if cleaned.endswith("```"):
                            cleaned = cleaned[:-3]
                        clips = json.loads(cleaned.strip())
                        if isinstance(clips, list) and len(clips) > 0:
                            print(f"Gemini ({model_name}) returned {len(clips)} viral clips!")
                            return clips[:max_clips]
                except Exception as m_err:
                    print(f"Model {model_name} attempt: {m_err}")
                    continue
        except Exception as e:
            print(f"[WARN] Gemini scoring failed: {e}. Falling back to heuristic arc detector.")

    # Fallback heuristic: find 35-50s continuous chunks at 15%, 45%, 75% marks
    clips = []
    target_len = 45.0
    for pct in [0.15, 0.45, 0.75]:
        target_start = duration * pct
        # Find closest sentence start
        best_s = min(sentences, key=lambda s: abs(s["start"] - target_start))
        start_t = best_s["start"]
        end_t = min(start_t + target_len, duration)
        # Find sentence boundary near end
        close_ends = [s["end"] for s in sentences if start_t + 25 <= s["end"] <= start_t + 55]
        if close_ends:
            end_t = close_ends[-1]

        clips.append({
            "start_time": round(start_t, 2),
            "end_time": round(end_t, 2),
            "viral_score": 88,
            "hook_rationale": "High energy sentence segment with natural narrative arc",
            "titles": [
                f"The Most Important Part of {round(start_t)}s",
                "Wait Until You Hear What Happened",
                "This Will Change How You Think"
            ],
            "description": f"Key takeaway from the discussion at {int(start_t)}s. Follow for more! #shorts #viral #insights",
            "tags": ["shorts", "viral", "highlights", "podcast", "advice", "insights", "knowledge", "trending"]
        })
    return clips[:max_clips]

def format_ass_time(seconds):
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = seconds % 60
    return f"{h}:{m:02d}:{s:05.2f}"

def generate_ass_subtitles(clip_words, clip_start, clip_end, ass_path):
    """
    Generates Hormozi-style animated ASS subtitles.
    Displays 2-4 word chunks with yellow highlight on active words.
    """
    ass_header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial Black,76,&H00FFFFFF,&H0000D7FF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,6,3,2,60,60,420,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    # Shift word times relative to clip_start
    rel_words = []
    for w in clip_words:
        if w["start"] >= clip_start and w["end"] <= clip_end:
            rel_words.append({
                "start": max(0.0, w["start"] - clip_start),
                "end": max(0.0, w["end"] - clip_start),
                "word": w["word"].upper()
            })

    events = []
    # Chunk words into groups of 3
    chunk_size = 3
    for i in range(0, len(rel_words), chunk_size):
        chunk = rel_words[i:i + chunk_size]
        if not chunk:
            continue
        c_start = chunk[0]["start"]
        c_end = chunk[-1]["end"] + 0.15

        # For each word inside the chunk, produce active highlight slice
        for active_idx, target_word in enumerate(chunk):
            w_start = target_word["start"]
            w_end = target_word["end"] if active_idx < len(chunk) - 1 else c_end

            if w_end <= w_start:
                w_end = w_start + 0.3

            # Format words with active word in bright yellow &H0000D7FF
            line_parts = []
            for idx, w in enumerate(chunk):
                if idx == active_idx:
                    line_parts.append(f"{{\\c&H0000D7FF\\fscx108\\fscy108}}{w['word']}{{\\r}}")
                else:
                    line_parts.append(f"{{\\c&H00FFFFFF}}{w['word']}{{\\r}}")

            styled_text = " ".join(line_parts)
            events.append(f"Dialogue: 0,{format_ass_time(w_start)},{format_ass_time(w_end)},Default,,0,0,0,,{styled_text}")

    with open(ass_path, "w", encoding="utf-8") as f:
        f.write(ass_header + "\n".join(events))

def render_shorts(source_mp4, transcript, clips, output_dir):
    print("[4/5] Rendering 9:16 vertical shorts with FFmpeg...")
    output_dir.mkdir(parents=True, exist_ok=True)
    results = []

    words = transcript["words"]

    for i, clip in enumerate(clips, 1):
        start = clip["start_time"]
        end = clip["end_time"]
        duration = round(end - start, 2)
        out_mp4 = output_dir / f"short_{i}.mp4"
        ass_path = output_dir / f"subs_{i}.ass"

        # Generate ASS subtitles for this clip
        generate_ass_subtitles(words, start, end, ass_path)

        print(f"Rendering Short {i}/{len(clips)}: {start}s -> {end}s ({duration}s)...")

        # FFmpeg filter:
        # 1. Background: scale to fill 1080x1920, boxblur 25
        # 2. Foreground: scale keeping aspect ratio inside 1080x1920
        # 3. Overlay foreground over blurred background
        # 4. Burn ASS subtitles
        # 5. Loudnorm audio normalization (-14 LUFS)
        vf_filter = (
            f"[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=25:25[bg];"
            f"[0:v]scale=1080:1920:force_original_aspect_ratio=decrease[fg];"
            f"[bg][fg]overlay=(W-w)/2:(H-h)/2,subtitles={ass_path.name}"
        )

        cmd = [
            "ffmpeg", "-y",
            "-ss", str(start),
            "-to", str(end),
            "-i", str(source_mp4),
            "-vf", vf_filter,
            "-af", "loudnorm=I=-14:LRA=11:TP=-1.5",
            "-c:v", "libx264",
            "-preset", "fast",
            "-crf", "22",
            "-c:a", "aac",
            "-b:a", "192k",
            str(out_mp4)
        ]
        
        # Run ffmpeg with workdir set to output_dir so subtitles relative filename works
        subprocess.run(cmd, cwd=str(output_dir), check=True)

        results.append({
            "clip_id": i,
            "filename": out_mp4.name,
            "start_time": start,
            "end_time": end,
            "duration": duration,
            "viral_score": clip.get("viral_score", 90),
            "hook_rationale": clip.get("hook_rationale", "Engaging section"),
            "titles": clip.get("titles", []),
            "description": clip.get("description", ""),
            "tags": clip.get("tags", [])
        })

    return results

def main():
    parser = argparse.ArgumentParser(description="YTS Automated Shorts Pipeline")
    parser.add_argument("--url", required=True, help="YouTube or video URL")
    parser.add_argument("--job-id", default="local", help="Job ID")
    parser.add_argument("--gemini-key", default=os.getenv("GEMINI_API_KEY", ""), help="Gemini API Key")
    parser.add_argument("--cookies", default=None, help="Path to YouTube cookies.txt")
    parser.add_argument("--max-clips", type=int, default=3, help="Max clips to extract")
    parser.add_argument("--output-dir", default="./output", help="Output directory")

    args = parser.parse_args()
    work_dir = Path("./work_temp")
    work_dir.mkdir(parents=True, exist_ok=True)
    output_dir = Path(args.output_dir)

    try:
        source_mp4, audio_wav = download_video(args.url, work_dir, cookies=args.cookies)
        transcript = transcribe_audio(audio_wav)
        clips = score_hooks_gemini(transcript, args.gemini_key, args.max_clips)
        rendered_clips = render_shorts(source_mp4, transcript, clips, output_dir)

        metadata = {
            "job_id": args.job_id,
            "source_url": args.url,
            "clips_count": len(rendered_clips),
            "clips": rendered_clips
        }

        meta_file = output_dir / "metadata.json"
        with open(meta_file, "w", encoding="utf-8") as f:
            json.dump(metadata, f, indent=2)

        print("[5/5] Pipeline finished successfully!")
        print(f"Metadata saved to {meta_file}")

    finally:
        # Cleanup temp work files to save disk space
        if work_dir.exists():
            import shutil
            shutil.rmtree(work_dir, ignore_errors=True)

if __name__ == "__main__":
    main()
