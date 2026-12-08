import { NextResponse } from 'next/server';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const jobId = searchParams.get('job_id');
    const customToken = searchParams.get('github_token');

    if (!jobId) {
      return NextResponse.json({ error: 'job_id is required' }, { status: 400 });
    }

    const token = customToken || process.env.GITHUB_TOKEN;
    const repoOwner = process.env.GITHUB_REPO_OWNER || 'udbhav-shrinet';
    const repoName = process.env.GITHUB_REPO_NAME || 'YTS';

    const headers: Record<string, string> = {
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    // 1. Check if release job-${jobId} exists
    const releaseUrl = `https://api.github.com/repos/${repoOwner}/${repoName}/releases/tags/job-${jobId}`;
    const releaseResp = await fetch(releaseUrl, { headers });

    if (releaseResp.ok) {
      const releaseData = await releaseResp.json();
      const assets: any[] = releaseData.assets || [];

      // Find metadata.json asset
      const metaAsset = assets.find((a: any) => a.name === 'metadata.json');
      let metadata: any = null;

      if (metaAsset && metaAsset.browser_download_url) {
        const metaResp = await fetch(metaAsset.browser_download_url);
        if (metaResp.ok) {
          metadata = await metaResp.json();
        }
      }

      // Map assets to clips
      if (metadata && metadata.clips) {
        metadata.clips = metadata.clips.map((clip: any) => {
          const matchedAsset = assets.find((a: any) => a.name === clip.filename);
          return {
            ...clip,
            download_url: matchedAsset ? matchedAsset.browser_download_url : null,
            size_mb: matchedAsset ? (matchedAsset.size / (1024 * 1024)).toFixed(2) : null,
          };
        });
      }

      return NextResponse.json({
        status: 'completed',
        job_id: jobId,
        release_url: releaseData.html_url,
        metadata,
      });
    }

    // 2. Check workflow run status
    const runsUrl = `https://api.github.com/repos/${repoOwner}/${repoName}/actions/runs?per_page=5`;
    const runsResp = await fetch(runsUrl, { headers });

    let runInfo = { status: 'queued', conclusion: null };
    if (runsResp.ok) {
      const runsData = await runsResp.json();
      const latestRun = (runsData.workflow_runs || [])[0];
      if (latestRun) {
        runInfo = {
          status: latestRun.status,
          conclusion: latestRun.conclusion,
        };
      }
    }

    return NextResponse.json({
      status: runInfo.status === 'completed' && runInfo.conclusion === 'failure' ? 'failed' : 'processing',
      run_status: runInfo.status,
      conclusion: runInfo.conclusion,
      job_id: jobId,
      message: 'Processing video in GitHub Actions cloud runner (Whisper -> Gemini Flash -> FFmpeg 9:16)...',
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
