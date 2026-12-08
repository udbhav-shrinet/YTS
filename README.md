# YTS — Autonomous Video to Viral Shorts Pipeline

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/udbhav-shrinet/YTS&env=GITHUB_TOKEN,GITHUB_REPO_OWNER,GITHUB_REPO_NAME)

**YTS** takes long-form YouTube videos, podcasts, and webinars and turns them into high-retention 9:16 vertical Shorts/Reels with:
- **Faster-Whisper** word-level audio alignment
- **Gemini Flash** 0–3s viral hook detection & narrative arc scoring
- **Hormozi-Style Animated Subtitles** (ASS format with dynamic colored word highlights)
- **Cinematic 9:16 Blurred Pillarbox** & EBU R128 (`-14.0 LUFS`) loudness normalization
- **Full SEO Pack:** 3 Curiosity-Gap Titles, SEO Description, 15+ Ranked Tags & Hashtags
- **Direct YouTube Publishing:** Upload rendered shorts directly to your YouTube channel via YouTube Data API v3

---

## ⚡ 100% Free Architecture ($0 Local & Cloud Spend)

Nothing runs on your local machine. You can close your laptop once a job is triggered.

```
┌────────────────────────────────────────────────────────┐
│  Vercel Web App (Next.js 16 + React 19)                │
│  - User inputs video URL & clicks "Cut Shorts"         │
│  - Dispatches job payload to GitHub Actions REST API   │
│  - Live status tracking & interactive Shorts showcase  │
└───────────────────────────┬────────────────────────────┘
                            │ POST /repos/{repo}/dispatches
                            ▼
┌────────────────────────────────────────────────────────┐
│  GitHub Actions Cloud Runner (Ubuntu 4-core, 16GB RAM) │
│  - Downloads video & extracts audio via yt-dlp         │
│  - faster-whisper word-level audio alignment           │
│  - Gemini Flash hook scoring & SEO metadata pack       │
│  - FFmpeg converts to 9:16 + burns animated subtitles  │
│  - Loudnorm audio normalization (-14.0 LUFS)           │
│  - Publishes MP4s & metadata.json to GitHub Release    │
└────────────────────────────────────────────────────────┘
```

---

## 🚀 Deploy to Vercel in 1 Minute

1. Fork or clone this repository to your GitHub account:
   ```bash
   gh repo fork udbhav-shrinet/YTS --clone
   ```
2. Import the repository into [Vercel](https://vercel.com).
3. Set the following **Environment Variables** in Vercel:
   - `GITHUB_TOKEN`: A GitHub Personal Access Token (classic) with `repo` and `workflow` scopes. (Allows Vercel to trigger the cloud worker).
   - `GITHUB_REPO_OWNER`: Your GitHub username (e.g. `udbhav-shrinet`).
   - `GITHUB_REPO_NAME`: `YTS`.
4. Deploy! Your web app is live on `https://your-project.vercel.app`.

---

## 🔑 Cloud Worker Secret

The GitHub Action worker requires a Gemini API key (already configured on this repository):
- **Repository Secret Name:** `GEMINI_API_KEY`
- Obtained from Google AI Studio or Google Cloud Console (Free Tier: 15 RPM / 1M TPM / 1500 RPD).

---

## 📺 Direct YouTube Publishing

To publish directly to your YouTube channel from the web app:
1. Click **"Publish Directly to YouTube"** on any generated Short.
2. Provide a YouTube OAuth Access Token with the `https://www.googleapis.com/auth/youtube.upload` scope.
   - Quick testing token: Generate a 1-hour token from the [Google OAuth 2.0 Playground](https://developers.google.com/oauthplayground) selecting the **YouTube Data API v3** (`youtube.upload`).
3. Select Privacy (**Public**, **Unlisted**, or **Private**) and click **Publish Now**.

---

## 🛠 Local Development (Optional)

```bash
# Install dependencies
pnpm install

# Run Next.js web interface
pnpm dev

# Run pipeline directly
python pipeline/process.py --url "<YOUTUBE_URL>" --max-clips 3
```

---

## 📄 License
MIT
