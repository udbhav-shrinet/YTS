'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Video,
  Play,
  Copy,
  Check,
  Download,
  Share2,
  ExternalLink,
  Settings,
  Flame,
  Clock,
  Tag,
  FileText,
  AlertCircle,
  Loader2,
  UploadCloud,
  CheckCircle2,
} from 'lucide-react';

function YoutubeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  );
}

interface Clip {
  clip_id: number;
  filename: string;
  start_time: number;
  end_time: number;
  duration: number;
  viral_score: number;
  hook_rationale: string;
  titles: string[];
  description: string;
  tags: string[];
  download_url: string | null;
  size_mb: string | null;
}

export default function HomePage() {
  const [videoUrl, setVideoUrl] = useState('');
  const [maxClips, setMaxClips] = useState(3);
  const [githubToken, setGithubToken] = useState('');
  const [showSettings, setShowSettings] = useState(false);

  const [loading, setLoading] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [clips, setClips] = useState<Clip[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // YouTube Upload Modal State
  const [uploadModalClip, setUploadModalClip] = useState<Clip | null>(null);
  const [ytAccessToken, setYtAccessToken] = useState('');
  const [ytTitle, setYtTitle] = useState('');
  const [ytDescription, setYtDescription] = useState('');
  const [ytPrivacy, setYtPrivacy] = useState<'public' | 'unlisted' | 'private'>('public');
  const [ytUploading, setYtUploading] = useState(false);
  const [ytSuccessUrl, setYtSuccessUrl] = useState<string | null>(null);
  const [ytError, setYtError] = useState<string | null>(null);

  // Poll status when jobId is active
  useEffect(() => {
    if (!jobId || jobStatus === 'completed' || jobStatus === 'failed') return;

    const interval = setInterval(async () => {
      try {
        const query = new URLSearchParams({ job_id: jobId });
        if (githubToken) query.set('github_token', githubToken);

        const resp = await fetch(`/api/status?${query.toString()}`);
        if (!resp.ok) return;

        const data = await resp.json();
        setJobStatus(data.status);

        if (data.status === 'completed' && data.metadata?.clips) {
          setClips(data.metadata.clips);
          setLoading(false);
        } else if (data.status === 'failed') {
          setErrorMessage('Processing failed on GitHub Actions cloud runner. Check repository Actions tab.');
          setLoading(false);
        }
      } catch (e) {
        console.error('Status poll error:', e);
      }
    }, 6000);

    return () => clearInterval(interval);
  }, [jobId, jobStatus, githubToken]);

  const handleStartPipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoUrl.trim()) return;

    setLoading(true);
    setErrorMessage(null);
    setClips([]);
    setJobStatus('queued');

    try {
      const resp = await fetch('/api/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          video_url: videoUrl.trim(),
          max_clips: maxClips,
          github_token: githubToken.trim() || undefined,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to dispatch cloud worker');
      }

      setJobId(data.job_id);
      setJobStatus('processing');
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred');
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const openYoutubeModal = (clip: Clip) => {
    setUploadModalClip(clip);
    setYtTitle(clip.titles?.[0] || 'Viral Short');
    setYtDescription(clip.description || '');
    setYtSuccessUrl(null);
    setYtError(null);
  };

  const handleDirectYoutubeUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadModalClip?.download_url || !ytAccessToken.trim()) return;

    setYtUploading(true);
    setYtError(null);

    try {
      const resp = await fetch('/api/youtube-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          video_url: uploadModalClip.download_url,
          title: ytTitle,
          description: ytDescription,
          tags: uploadModalClip.tags,
          access_token: ytAccessToken.trim(),
          privacy_status: ytPrivacy,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to publish to YouTube');
      }

      setYtSuccessUrl(data.youtube_url);
    } catch (err: any) {
      setYtError(err.message || 'YouTube publish failed');
    } finally {
      setYtUploading(false);
    }
  };

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 pb-24">
      {/* Top Navigation */}
      <header className="border-b border-zinc-800/80 bg-zinc-900/40 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 font-bold tracking-wider">
              YTS
            </div>
            <div>
              <span className="font-semibold text-zinc-100 tracking-tight">YTS Pipeline</span>
              <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 font-medium">
                100% Free Cloud
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 px-3 py-1.5 rounded-lg border border-zinc-800 hover:border-zinc-700 transition"
            >
              <Settings className="w-3.5 h-3.5" />
              Settings
            </button>
            <a
              href="https://github.com/udbhav-shrinet/YTS"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-xs font-medium text-purple-400 hover:text-purple-300 px-3 py-1.5 rounded-lg bg-purple-500/10 border border-purple-500/20 transition"
            >
              GitHub Repo
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 pt-12">
        {/* Settings Box (Optional override) */}
        {showSettings && (
          <div className="mb-8 p-5 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-200 flex items-center gap-2">
                <Settings className="w-4 h-4 text-purple-400" />
                Pipeline & API Credentials
              </h3>
              <span className="text-xs text-zinc-500">Optional if set on Vercel</span>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-zinc-400 block mb-1">
                  GitHub Personal Access Token (Classic with <code>repo</code> & <code>workflow</code> scopes)
                </label>
                <input
                  type="password"
                  placeholder="ghp_xxxxxxxxxxxx (Needed if GITHUB_TOKEN not configured in Vercel env)"
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-purple-500/60"
                />
              </div>
            </div>
          </div>
        )}

        {/* Hero Form */}
        <div className="text-center space-y-3 mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            Autonomous Viral Hook Detection & 9:16 Re-centering
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-zinc-100 tracking-tight">
            Cut Long Videos into High-Retention Shorts
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 max-w-xl mx-auto">
            Whisper word-level audio alignment, Gemini Flash narrative arc scoring, Hormozi-style animated subtitles, and complete YouTube SEO packs.
          </p>
        </div>

        {/* Video Input Box */}
        <form onSubmit={handleStartPipeline} className="space-y-4">
          <div className="relative rounded-2xl bg-zinc-900/90 border border-zinc-800 p-2 shadow-2xl focus-within:border-purple-500/50 transition">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="flex-1 flex items-center gap-2 px-3">
                <Video className="w-5 h-5 text-zinc-500" />
                <input
                  type="url"
                  required
                  placeholder="Paste YouTube video or podcast URL (e.g. https://www.youtube.com/watch?v=...)"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  disabled={loading}
                  className="w-full bg-transparent text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none py-2.5"
                />
              </div>

              <div className="flex items-center gap-2 px-2 pb-2 sm:pb-0">
                <div className="flex items-center gap-1.5 px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-zinc-300">
                  <span>Clips:</span>
                  <select
                    value={maxClips}
                    onChange={(e) => setMaxClips(Number(e.target.value))}
                    disabled={loading}
                    className="bg-transparent text-purple-400 font-semibold focus:outline-none cursor-pointer"
                  >
                    <option value={1} className="bg-zinc-900">1</option>
                    <option value={2} className="bg-zinc-900">2</option>
                    <option value={3} className="bg-zinc-900">3</option>
                    <option value={4} className="bg-zinc-900">4</option>
                    <option value={5} className="bg-zinc-900">5</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={loading || !videoUrl.trim()}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-medium text-sm transition shadow-lg shadow-purple-600/20"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Cut Shorts
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </form>

        {/* Error Notification */}
        {errorMessage && (
          <div className="mt-6 p-4 rounded-xl bg-red-950/40 border border-red-800/60 text-red-300 text-xs flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">Dispatch Notice</p>
              <p>{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Progress Tracker Card */}
        {loading && (
          <div className="mt-8 p-6 rounded-2xl bg-zinc-900/60 border border-zinc-800 space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-4">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
                  <Loader2 className="w-4 h-4 text-purple-400 animate-spin" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-zinc-200">Cloud Pipeline Active</h4>
                  <p className="text-xs text-zinc-500">Job ID: {jobId || 'Initializing'}</p>
                </div>
              </div>
              <a
                href="https://github.com/udbhav-shrinet/YTS/actions"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1 font-medium"
              >
                View Live Actions Log
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/60 flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-zinc-300">1. Fast yt-dlp Video & Audio Fetch</span>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/60 flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-zinc-300">2. faster-whisper Word Alignment</span>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/60 flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 animate-pulse" />
                <span className="text-zinc-300">3. Gemini Flash 0-3s Hook Scoring</span>
              </div>
              <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/60 flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-zinc-600 shrink-0" />
                <span className="text-zinc-500">4. 9:16 Render & Animated Subtitles</span>
              </div>
            </div>
          </div>
        )}

        {/* Results Showcase Gallery */}
        {clips.length > 0 && (
          <div className="mt-12 space-y-8">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
                  <Flame className="w-5 h-5 text-amber-400" />
                  Generated Viral Shorts ({clips.length})
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Ready with word-level subtitles, curiosity-gap titles, and YouTube tags.
                </p>
              </div>
            </div>

            <div className="space-y-8">
              {clips.map((clip) => (
                <div
                  key={clip.clip_id}
                  className="rounded-3xl bg-zinc-900/70 border border-zinc-800 p-5 sm:p-7 shadow-xl space-y-6"
                >
                  <div className="flex flex-col lg:flex-row gap-6">
                    {/* Left: 9:16 Video Player */}
                    <div className="w-full lg:w-72 shrink-0">
                      <div className="relative aspect-[9/16] w-full max-w-[280px] mx-auto rounded-2xl overflow-hidden bg-black border border-zinc-800 shadow-lg">
                        {clip.download_url ? (
                          <video
                            src={clip.download_url}
                            controls
                            playsInline
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-zinc-500 text-xs p-4 text-center">
                            <Play className="w-8 h-8 text-zinc-700 mb-2" />
                            Rendering in progress...
                          </div>
                        )}
                      </div>

                      {/* Download & Direct YouTube Upload Action Bar */}
                      <div className="mt-4 flex flex-col gap-2">
                        {clip.download_url && (
                          <a
                            href={clip.download_url}
                            download={clip.filename}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold transition"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Download MP4 ({clip.size_mb || '15'} MB)
                          </a>
                        )}

                        <button
                          onClick={() => openYoutubeModal(clip)}
                          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition shadow-md shadow-red-600/20"
                        >
                          <YoutubeIcon className="w-4 h-4" />
                          Publish Directly to YouTube
                        </button>
                      </div>
                    </div>

                    {/* Right: SEO Pack & Narrative Details */}
                    <div className="flex-1 space-y-5">
                      {/* Metric Badges */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold">
                          <Flame className="w-3.5 h-3.5 text-amber-400" />
                          {clip.viral_score}/100 Viral Retention
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-800 text-zinc-300 text-xs">
                          <Clock className="w-3 h-3 text-zinc-400" />
                          {clip.duration}s ({clip.start_time}s – {clip.end_time}s)
                        </span>
                      </div>

                      {/* Hook Rationale */}
                      <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800/80 text-xs space-y-1">
                        <span className="text-zinc-500 font-semibold block uppercase tracking-wider text-[10px]">
                          Hook & Retention Rationale
                        </span>
                        <p className="text-zinc-300 italic">"{clip.hook_rationale}"</p>
                      </div>

                      {/* SEO Titles */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                            Curiosity-Gap Titles (Pick One)
                          </label>
                        </div>
                        <div className="space-y-1.5">
                          {clip.titles?.map((title, tIdx) => (
                            <div
                              key={tIdx}
                              className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/80 text-xs text-zinc-200 hover:border-zinc-700 transition"
                            >
                              <span className="font-medium truncate">{title}</span>
                              <button
                                onClick={() => copyToClipboard(title, `title_${clip.clip_id}_${tIdx}`)}
                                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 shrink-0 transition"
                                title="Copy title"
                              >
                                {copiedKey === `title_${clip.clip_id}_${tIdx}` ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Description */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-blue-400" />
                            SEO Optimized Description
                          </label>
                          <button
                            onClick={() => copyToClipboard(clip.description, `desc_${clip.clip_id}`)}
                            className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 transition"
                          >
                            {copiedKey === `desc_${clip.clip_id}` ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" /> Copy Full Description
                              </>
                            )}
                          </button>
                        </div>
                        <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80 text-xs text-zinc-300 whitespace-pre-line leading-relaxed max-h-28 overflow-y-auto">
                          {clip.description}
                        </div>
                      </div>

                      {/* Tags */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                            <Tag className="w-3.5 h-3.5 text-emerald-400" />
                            High-Rank Keywords & Hashtags ({clip.tags?.length || 0})
                          </label>
                          <button
                            onClick={() => copyToClipboard(clip.tags.join(', '), `tags_${clip.clip_id}`)}
                            className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 transition"
                          >
                            {copiedKey === `tags_${clip.clip_id}` ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" /> Copy All Tags
                              </>
                            )}
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {clip.tags?.map((tag, tagIdx) => (
                            <span
                              key={tagIdx}
                              className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-400 font-mono"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* YouTube Direct Upload Modal */}
      {uploadModalClip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 sm:p-8 max-w-lg w-full space-y-5 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-2 text-zinc-100 font-bold text-base">
                <YoutubeIcon className="w-5 h-5 text-red-500" />
                Publish Short Directly to YouTube
              </div>
              <button
                onClick={() => setUploadModalClip(null)}
                className="text-zinc-500 hover:text-zinc-300 text-sm font-semibold"
              >
                ✕
              </button>
            </div>

            {ytSuccessUrl ? (
              <div className="p-5 rounded-2xl bg-emerald-950/40 border border-emerald-800/60 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <h4 className="text-base font-bold text-emerald-200">Short Published Successfully!</h4>
                <p className="text-xs text-zinc-300">Your video is live on YouTube.</p>
                <a
                  href={ytSuccessUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition"
                >
                  Open YouTube Short
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : (
              <form onSubmit={handleDirectYoutubeUpload} className="space-y-4">
                <div>
                  <label className="text-xs text-zinc-300 block mb-1 font-medium">
                    YouTube OAuth Access Token (Scope: <code>youtube.upload</code>)
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="ya29.a0AfH6SM..."
                    value={ytAccessToken}
                    onChange={(e) => setYtAccessToken(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-red-500"
                  />
                  <p className="text-[10px] text-zinc-500 mt-1">
                    Get an instant 1-hour token from Google OAuth 2.0 Playground or your Google Cloud OAuth app.
                  </p>
                </div>

                <div>
                  <label className="text-xs text-zinc-300 block mb-1 font-medium">Video Title</label>
                  <input
                    type="text"
                    required
                    value={ytTitle}
                    onChange={(e) => setYtTitle(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="text-xs text-zinc-300 block mb-1 font-medium">Description</label>
                  <textarea
                    rows={3}
                    value={ytDescription}
                    onChange={(e) => setYtDescription(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="text-xs text-zinc-300 block mb-1 font-medium">Privacy Status</label>
                  <select
                    value={ytPrivacy}
                    onChange={(e: any) => setYtPrivacy(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-zinc-200 focus:outline-none focus:border-red-500"
                  >
                    <option value="public">Public (Everyone can search & view)</option>
                    <option value="unlisted">Unlisted (Anyone with link can view)</option>
                    <option value="private">Private (Only you can view)</option>
                  </select>
                </div>

                {ytError && (
                  <div className="p-3 rounded-xl bg-red-950/40 border border-red-800 text-red-300 text-xs">
                    {ytError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setUploadModalClip(null)}
                    className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-zinc-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={ytUploading || !ytAccessToken.trim()}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-semibold text-xs transition"
                  >
                    {ytUploading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading to YouTube...
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-4 h-4" /> Publish Now
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
