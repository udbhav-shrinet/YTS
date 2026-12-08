import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      video_url,
      title,
      description,
      tags = [],
      access_token,
      privacy_status = 'public',
    } = body;

    if (!video_url) {
      return NextResponse.json({ error: 'video_url is required' }, { status: 400 });
    }
    if (!access_token) {
      return NextResponse.json({
        error: 'YouTube OAuth Access Token is required with scope https://www.googleapis.com/auth/youtube.upload.'
      }, { status: 401 });
    }

    // Step 1: Initiate Resumable Upload Session
    const metadata = {
      snippet: {
        title: title || 'Viral Short',
        description: description || 'Generated with YTS',
        tags: Array.isArray(tags) ? tags.slice(0, 30) : [],
        categoryId: '22', // People & Blogs
      },
      status: {
        privacyStatus: privacy_status,
        selfDeclaredMadeForKids: false,
      },
    };

    const initUrl = 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status';
    const initResp = await fetch(initUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${access_token}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': 'video/mp4',
      },
      body: JSON.stringify(metadata),
    });

    if (!initResp.ok) {
      const errText = await initResp.text();
      return NextResponse.json({
        error: `YouTube API upload initiation failed (${initResp.status}): ${errText}`,
      }, { status: initResp.status });
    }

    const uploadUrl = initResp.headers.get('location');
    if (!uploadUrl) {
      return NextResponse.json({ error: 'Failed to obtain resumable upload location from YouTube.' }, { status: 500 });
    }

    // Step 2: Stream MP4 file from GitHub Release asset to YouTube upload endpoint
    const videoStreamResp = await fetch(video_url);
    if (!videoStreamResp.ok) {
      return NextResponse.json({ error: 'Failed to download short video buffer from release.' }, { status: 502 });
    }

    const videoBuffer = await videoStreamResp.arrayBuffer();

    const uploadResp = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Length': String(videoBuffer.byteLength),
      },
      body: videoBuffer,
    });

    if (!uploadResp.ok) {
      const uploadErr = await uploadResp.text();
      return NextResponse.json({
        error: `YouTube binary upload failed (${uploadResp.status}): ${uploadErr}`,
      }, { status: uploadResp.status });
    }

    const uploadedVideo = await uploadResp.json();
    const videoId = uploadedVideo.id;

    return NextResponse.json({
      success: true,
      video_id: videoId,
      youtube_url: `https://youtube.com/shorts/${videoId}`,
      title: uploadedVideo.snippet?.title,
      privacy_status: uploadedVideo.status?.privacyStatus,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
