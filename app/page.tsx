'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Video,
  Play,
  Copy,
  Check,
  Download,
  ExternalLink,
  Settings,
  Flame,
  Clock,
  Tag,
  FileText,
  AlertCircle,
  Loader2,
  Terminal,
  CheckCircle2,
  RotateCcw,
  Sliders,
  ArrowRight
} from 'lucide-react';

interface Step {
  name: string;
  status: string;
  conclusion: string | null;
  started_at?: string;
  completed_at?: string;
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

function YoutubeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  );
}

export default function HomePage() {
  const [videoUrl, setVideoUrl] = useState('');
  const [maxClips, setMaxClips] = useState(3);
  const [githubToken, setGithubToken] = useState('');
  const [ytCookies, setYtCookies] = useState('');
  const [showSettings, setShowSettings] = useState(false);

  const [loading, setLoading] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<string | null>(null);
  const [jobSteps, setJobSteps] = useState<Step[]>([]);
  const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [clips, setClips] = useState<Clip[]>([]);
  const [selectedClipIndex, setSelectedClipIndex] = useState(0);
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

  const logsEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll terminal
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [terminalLogs, jobSteps]);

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

        if (data.steps && Array.isArray(data.steps)) {
          setJobSteps(data.steps);
        }

        if (data.status === 'completed' && data.metadata?.clips) {
          setClips(data.metadata.clips);
          setLoading(false);
          setTerminalLogs((prev) => [
            ...prev,
            `[${new Date().toLocaleTimeString()}] ✨ All ${data.metadata.clips.length} shorts rendered & ready for download!`,
          ]);
        } else if (data.status === 'failed') {
          const failedStep = data.steps?.find((s: Step) => s.conclusion === 'failure');
          const stepName = failedStep ? failedStep.name : 'Pipeline step';
          setErrorMessage(`Execution failed at: "${stepName}". Check runner logs below.`);
          setLoading(false);
        }
      } catch (e) {
        console.error('Status poll error:', e);
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [jobId, jobStatus, githubToken]);

  const handleStartPipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoUrl.trim()) return;

    setLoading(true);
    setErrorMessage(null);
    setClips([]);
    setJobSteps([]);
    setJobStatus('queued');

    const startLogs = [
      `[${new Date().toLocaleTimeString()}] 🚀 Initiating autonomous video pipeline...`,
      `[${new Date().toLocaleTimeString()}] 🎯 Target URL: ${videoUrl.trim()}`,
      `[${new Date().toLocaleTimeString()}] ⚙️ Clip target: ${maxClips} shorts (30–60s arcs)`,
      `[${new Date().toLocaleTimeString()}] ☁️ Dispatching ephemeral cloud runner (Ubuntu 4-core, 16GB RAM)...`,
    ];
    setTerminalLogs(startLogs);

    try {
      const resp = await fetch('/api/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          video_url: videoUrl.trim(),
          max_clips: maxClips,
          github_token: githubToken.trim() || undefined,
          cookies: ytCookies.trim() || undefined,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Failed to dispatch cloud worker');
      }

      setJobId(data.job_id);
      setJobStatus('processing');
      setTerminalLogs((prev) => [
        ...prev,
        `[${new Date().toLocaleTimeString()}] 📦 Job queued with ID: ${data.job_id}`,
        `[${new Date().toLocaleTimeString()}] 🔄 Waiting for cloud runner pickup...`,
      ]);
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred');
      setLoading(false);
      setTerminalLogs((prev) => [
        ...prev,
        `[${new Date().toLocaleTimeString()}] ❌ Dispatch error: ${err.message}`,
      ]);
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

  const handleUrlChange = (val: string) => {
    let clean = val.trim();
    try {
      const decoded = decodeURIComponent(clean);
      const m = decoded.match(/(?:v=|\/shorts\/|\/embed\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
      if (m && m[1]) {
        clean = `https://www.youtube.com/watch?v=${m[1]}`;
      }
    } catch (e) {}
    setVideoUrl(clean);
  };

  const activeClip = clips[selectedClipIndex] || clips[0];

  return (
    <main className="min-h-screen bg-[#09090b] text-zinc-100 selection:bg-purple-500/20 selection:text-purple-300">
      {/* Sleek Top Bar */}
      <header className="border-b border-zinc-800/60 bg-[#09090b]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center font-bold text-white text-xs shadow-md shadow-purple-500/20">
              Y
            </div>
            <span className="font-semibold text-sm tracking-tight text-zinc-200">YTS Pipeline</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
              Zero-Compute Cloud
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 px-2.5 py-1 rounded-md hover:bg-zinc-800/60 transition"
            >
              <Settings className="w-3.5 h-3.5" />
              Settings
            </button>
            <a
              href="https://github.com/udbhav-shrinet/YTS"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-zinc-400 hover:text-zinc-200 flex items-center gap-1 transition"
            >
              GitHub
              <ExternalLink className="w-3 h-3 text-zinc-500" />
            </a>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="max-w-4xl mx-auto px-4 pt-12 pb-24 space-y-10">
        {/* Settings Drawer (Clean Modal-like) */}
        {showSettings && (
          <div className="p-4 rounded-xl bg-zinc-900/90 border border-zinc-800 text-xs space-y-3 animate-in fade-in">
            <div className="flex items-center justify-between">
              <span className="font-medium text-zinc-200 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-purple-400" />
                Optional Overrides
              </span>
              <button onClick={() => setShowSettings(false)} className="text-zinc-500 hover:text-zinc-300">
                ✕
              </button>
            </div>
            <div>
              <label className="text-zinc-400 block mb-1">
                Custom GitHub Personal Access Token (Only if self-hosting without Vercel env):
              </label>
              <input
                type="password"
                placeholder="ghp_xxxxxxxxxxxx"
                value={githubToken}
                onChange={(e) => setGithubToken(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-zinc-200 focus:outline-none focus:border-purple-500"
              />
            </div>
            <div>
              <label className="text-zinc-400 block mb-1">
                YouTube Cookies / Netscape Format (Optional — for restricted or bot-gated videos):
              </label>
              <textarea
                rows={3}
                placeholder="Paste Netscape cookies.txt content here to bypass YouTube datacenter checks..."
                value={ytCookies}
                onChange={(e) => setYtCookies(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2 text-zinc-200 font-mono text-[11px] focus:outline-none focus:border-purple-500"
              />
            </div>
          </div>
        )}

        {/* Hero Section */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            Gemini Flash 0-3s Hook Scoring + Hormozi Subtitles
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-100">
            Cut Long Videos into Viral Shorts
          </h1>
          <p className="text-zinc-400 text-sm max-w-lg mx-auto">
            Drop any YouTube video or podcast. Get 9:16 vertical shorts with animated subtitles, curiosity-gap titles, and 1-click YouTube publishing.
          </p>
        </div>

        {/* Minimal Hero Input */}
        <form onSubmit={handleStartPipeline} className="space-y-3">
          <div className="p-1.5 rounded-2xl bg-zinc-900/90 border border-zinc-800 shadow-2xl focus-within:border-purple-500/60 transition flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex-1 flex items-center gap-2.5 px-3">
              <Video className="w-4 h-4 text-zinc-500 shrink-0" />
              <input
                type="url"
                required
                placeholder="Paste YouTube video or podcast link..."
                value={videoUrl}
                onChange={(e) => handleUrlChange(e.target.value)}
                disabled={loading}
                className="w-full bg-transparent text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none py-2"
              />
            </div>

            <div className="flex items-center gap-2 px-2 pb-2 sm:pb-0">
              {/* Clips selector */}
              <div className="flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-1.5 text-xs text-zinc-400">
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
                  <option value={5} className="bg-zinc-900">5</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={loading || !videoUrl.trim()}
                className="flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white font-medium text-xs sm:text-sm transition shadow-lg shadow-purple-600/20 shrink-0"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <span>Generate Shorts</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Live Terminal & Runner Log Console */}
        {(loading || terminalLogs.length > 0 || jobSteps.length > 0) && (
          <div className="rounded-2xl bg-zinc-950 border border-zinc-800/80 shadow-2xl overflow-hidden font-mono text-xs">
            {/* Terminal Window Header */}
            <div className="bg-zinc-900/90 px-4 py-2.5 border-b border-zinc-800/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
                <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                <span className="ml-2 text-zinc-400 text-[11px] font-sans flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-zinc-500" />
                  cloud-runner: {jobId || 'pending'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {jobStatus === 'completed' && (
                  <span className="text-emerald-400 text-[10px] bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                    DONE
                  </span>
                )}
                {jobStatus === 'failed' && (
                  <span className="text-red-400 text-[10px] bg-red-500/10 px-2 py-0.5 rounded border border-red-500/20">
                    FAILED
                  </span>
                )}
                {jobStatus === 'processing' && (
                  <span className="text-purple-400 text-[10px] bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20 flex items-center gap-1">
                    <Loader2 className="w-2.5 h-2.5 animate-spin" />
                    RUNNING
                  </span>
                )}
                <a
                  href="https://github.com/udbhav-shrinet/YTS/actions"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-zinc-500 hover:text-zinc-300 text-[11px] font-sans flex items-center gap-1"
                >
                  GitHub Run <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>

            {/* Terminal Body */}
            <div className="p-4 space-y-2 max-h-64 overflow-y-auto text-zinc-300 bg-black/40">
              {terminalLogs.map((log, idx) => (
                <div key={idx} className="leading-relaxed text-zinc-400">
                  {log}
                </div>
              ))}

              {/* Granular Step Tracking */}
              {jobSteps.map((step, sIdx) => {
                const isSuccess = step.conclusion === 'success';
                const isFail = step.conclusion === 'failure';
                const isRunning = step.status === 'in_progress';

                return (
                  <div key={sIdx} className="flex items-center gap-2 py-0.5">
                    {isSuccess && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    {isFail && <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                    {isRunning && <Loader2 className="w-3.5 h-3.5 text-purple-400 animate-spin shrink-0" />}
                    {!isSuccess && !isFail && !isRunning && (
                      <div className="w-3.5 h-3.5 rounded-full border border-zinc-700 shrink-0" />
                    )}
                    <span
                      className={
                        isSuccess
                          ? 'text-zinc-300'
                          : isFail
                          ? 'text-red-400 font-semibold'
                          : isRunning
                          ? 'text-purple-300'
                          : 'text-zinc-600'
                      }
                    >
                      {step.name}
                    </span>
                  </div>
                );
              })}

              {errorMessage && (
                <div className="mt-3 p-2.5 rounded bg-red-950/40 border border-red-800/80 text-red-300 text-[11px] flex items-center justify-between">
                  <span>{errorMessage}</span>
                  <button
                    onClick={handleStartPipeline}
                    className="flex items-center gap-1 px-2.5 py-1 bg-red-900/60 hover:bg-red-800/80 text-white rounded text-[10px] font-sans"
                  >
                    <RotateCcw className="w-3 h-3" /> Retry
                  </button>
                </div>
              )}

              {loading && <div className="text-purple-400 animate-pulse">_</div>}
              <div ref={logsEndRef} />
            </div>
          </div>
        )}

        {/* Results Showcase Gallery */}
        {clips.length > 0 && (
          <div className="space-y-6 pt-4 animate-in fade-in duration-300">
            {/* Header + Clip Tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800/80 pb-4">
              <div>
                <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
                  <Flame className="w-4 h-4 text-amber-400" />
                  Generated Shorts ({clips.length})
                </h2>
                <p className="text-xs text-zinc-400">
                  Select a short to inspect SEO metadata, preview, or publish.
                </p>
              </div>

              {/* Clip Picker Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {clips.map((c, idx) => (
                  <button
                    key={c.clip_id}
                    onClick={() => setSelectedClipIndex(idx)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition shrink-0 ${
                      selectedClipIndex === idx
                        ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
                        : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                    }`}
                  >
                    Short #{idx + 1} ({c.duration}s)
                  </button>
                ))}
              </div>
            </div>

            {/* Active Short Inspector */}
            {activeClip && (
              <div className="rounded-3xl bg-zinc-900/60 border border-zinc-800/80 p-5 sm:p-7 shadow-xl">
                <div className="flex flex-col lg:flex-row gap-8">
                  {/* Left: 9:16 Video Player */}
                  <div className="w-full lg:w-72 shrink-0 flex flex-col items-center">
                    <div className="aspect-[9/16] w-full max-w-[260px] rounded-2xl overflow-hidden bg-black border border-zinc-800 shadow-2xl relative">
                      {activeClip.download_url ? (
                        <video
                          src={activeClip.download_url}
                          controls
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-zinc-500 text-xs text-center p-4">
                          <Play className="w-8 h-8 text-zinc-700 mb-2" />
                          Video rendering...
                        </div>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="w-full max-w-[260px] mt-4 space-y-2">
                      {activeClip.download_url && (
                        <a
                          href={activeClip.download_url}
                          download={activeClip.filename}
                          className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold transition"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download MP4 ({activeClip.size_mb || '12'} MB)
                        </a>
                      )}

                      <button
                        onClick={() => openYoutubeModal(activeClip)}
                        className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition shadow-md shadow-red-600/20"
                      >
                        <YoutubeIcon className="w-4 h-4" />
                        Publish to YouTube
                      </button>
                    </div>
                  </div>

                  {/* Right: SEO Pack */}
                  <div className="flex-1 space-y-5">
                    {/* Retention pill & rationale */}
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-bold">
                        <Flame className="w-3.5 h-3.5" />
                        {activeClip.viral_score}% Retention
                      </span>
                      <span className="text-xs text-zinc-500">
                        {activeClip.start_time}s – {activeClip.end_time}s
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800/80 text-xs text-zinc-300 italic">
                      "{activeClip.hook_rationale}"
                    </div>

                    {/* Titles */}
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                        Curiosity-Gap Titles (Click to Copy)
                      </label>
                      <div className="space-y-1.5">
                        {activeClip.titles?.map((title, tIdx) => (
                          <div
                            key={tIdx}
                            onClick={() => copyToClipboard(title, `title_${tIdx}`)}
                            className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-zinc-700 cursor-pointer text-xs transition"
                          >
                            <span className="font-medium text-zinc-200">{title}</span>
                            <div className="text-zinc-500 hover:text-zinc-300 shrink-0">
                              {copiedKey === `title_${tIdx}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Description */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-blue-400" />
                          SEO Description
                        </label>
                        <button
                          onClick={() => copyToClipboard(activeClip.description, 'desc')}
                          className="text-[11px] text-zinc-400 hover:text-zinc-200 flex items-center gap-1"
                        >
                          {copiedKey === 'desc' ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copy
                            </>
                          )}
                        </button>
                      </div>
                      <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 whitespace-pre-line leading-relaxed max-h-24 overflow-y-auto">
                        {activeClip.description}
                      </div>
                    </div>

                    {/* Tags */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5 text-emerald-400" />
                          Tags ({activeClip.tags?.length || 0})
                        </label>
                        <button
                          onClick={() => copyToClipboard(activeClip.tags.join(', '), 'tags')}
                          className="text-[11px] text-zinc-400 hover:text-zinc-200 flex items-center gap-1"
                        >
                          {copiedKey === 'tags' ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copy All
                            </>
                          )}
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {activeClip.tags?.map((t, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-400"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* YouTube Direct Upload Modal */}
      {uploadModalClip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 sm:p-7 max-w-md w-full space-y-4 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2 text-zinc-100 font-bold text-sm">
                <YoutubeIcon className="w-4 h-4 text-red-500" />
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
              <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-800/60 text-center space-y-3">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                <h4 className="text-sm font-bold text-emerald-200">Video Published!</h4>
                <a
                  href={ytSuccessUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition"
                >
                  Open on YouTube
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ) : (
              <form onSubmit={handleDirectYoutubeUpload} className="space-y-3 text-xs">
                <div>
                  <label className="text-zinc-300 block mb-1 font-medium">
                    YouTube OAuth Access Token (Scope: <code>youtube.upload</code>)
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="ya29.a0AfH6SM..."
                    value={ytAccessToken}
                    onChange={(e) => setYtAccessToken(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200 focus:outline-none focus:border-red-500"
                  />
                  <p className="text-[10px] text-zinc-500 mt-1">
                    Get an instant 1-hour token from Google OAuth 2.0 Playground.
                  </p>
                </div>

                <div>
                  <label className="text-zinc-300 block mb-1 font-medium">Short Title</label>
                  <input
                    type="text"
                    required
                    value={ytTitle}
                    onChange={(e) => setYtTitle(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200 focus:outline-none focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="text-zinc-300 block mb-1 font-medium">Privacy Status</label>
                  <select
                    value={ytPrivacy}
                    onChange={(e: any) => setYtPrivacy(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200 focus:outline-none focus:border-red-500"
                  >
                    <option value="public">Public</option>
                    <option value="unlisted">Unlisted</option>
                    <option value="private">Private</option>
                  </select>
                </div>

                {ytError && (
                  <div className="p-2.5 rounded-xl bg-red-950/40 border border-red-800 text-red-300 text-[11px]">
                    {ytError}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setUploadModalClip(null)}
                    className="px-3 py-1.5 rounded-lg text-zinc-400 hover:text-zinc-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={ytUploading || !ytAccessToken.trim()}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-semibold transition"
                  >
                    {ytUploading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading...
                      </>
                    ) : (
                      'Publish Now'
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
