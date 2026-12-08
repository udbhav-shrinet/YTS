import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { video_url, max_clips = 3, github_token, cookies } = body;

    let cleanUrl = video_url.trim();
    try {
      const decoded = decodeURIComponent(cleanUrl);
      const match = decoded.match(/(?:v=|\/shorts\/|\/embed\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
      if (match && match[1]) {
        cleanUrl = `https://www.youtube.com/watch?v=${match[1]}`;
      }
    } catch (e) {
      // keep original if decoding fails
    }

    const token = github_token || process.env.GITHUB_TOKEN;
    if (!token) {
      return NextResponse.json({
        error: 'GitHub Token required. Set GITHUB_TOKEN in your Vercel project environment variables, or enter a GitHub Personal Access Token (classic with repo & workflow scope).'
      }, { status: 401 });
    }

    const jobId = `yts_${Date.now()}`;
    const repoOwner = process.env.GITHUB_REPO_OWNER || 'udbhav-shrinet';
    const repoName = process.env.GITHUB_REPO_NAME || 'YTS';

    // Dispatch GitHub Action via repository_dispatch
    const dispatchUrl = `https://api.github.com/repos/${repoOwner}/${repoName}/dispatches`;
    const resp = await fetch(dispatchUrl, {
      method: 'POST',
      headers: {
        'Accept': 'application/vnd.github+json',
        'Authorization': `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        event_type: 'process_video',
        client_payload: {
          video_url: cleanUrl,
          job_id: jobId,
          max_clips: String(max_clips),
          cookies: cookies || '',
        },
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      return NextResponse.json({
        error: `GitHub Dispatch failed (${resp.status}): ${errText}`
      }, { status: resp.status });
    }

    return NextResponse.json({
      success: true,
      job_id: jobId,
      message: 'Cloud processing job queued on GitHub Actions successfully.',
      repo_url: `https://github.com/${repoOwner}/${repoName}/actions`,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
