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

    // 2. Check workflow run status and live job steps
    const runsUrl = `https://api.github.com/repos/${repoOwner}/${repoName}/actions/runs?per_page=5`;
    const runsResp = await fetch(runsUrl, { headers });

    let runInfo = { id: null, status: 'queued', conclusion: null };
    let steps: any[] = [];

    if (runsResp.ok) {
      const runsData = await runsResp.json();
      const latestRun = (runsData.workflow_runs || [])[0];
      if (latestRun) {
        runInfo = {
          id: latestRun.id,
          status: latestRun.status,
          conclusion: latestRun.conclusion,
        };

        // Fetch granular job steps for live log terminal
        try {
          const jobsUrl = `https://api.github.com/repos/${repoOwner}/${repoName}/actions/runs/${latestRun.id}/jobs`;
          const jobsResp = await fetch(jobsUrl, { headers });
          if (jobsResp.ok) {
            const jobsData = await jobsResp.json();
            const firstJob = (jobsData.jobs || [])[0];
            if (firstJob && firstJob.steps) {
              steps = firstJob.steps.map((s: any) => ({
                name: s.name,
                status: s.status, // "queued", "in_progress", "completed"
                conclusion: s.conclusion, // "success", "failure", "skipped", null
                started_at: s.started_at,
                completed_at: s.completed_at,
              }));
            }
          }
        } catch (e) {
          console.error('Failed to fetch job steps:', e);
        }
      }
    }

    const isFailed = runInfo.status === 'completed' && runInfo.conclusion === 'failure';

    return NextResponse.json({
      status: isFailed ? 'failed' : 'processing',
      run_status: runInfo.status,
      conclusion: runInfo.conclusion,
      run_id: runInfo.id,
      job_id: jobId,
      steps,
      message: isFailed
        ? 'Workflow run failed. See step logs below.'
        : 'Processing video in GitHub Actions cloud runner...',
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
