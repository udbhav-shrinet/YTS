import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'YTS — Autonomous Video to Viral Shorts Pipeline',
  description: 'Convert long-form podcasts, webinars, and YouTube videos into 9:16 vertical shorts with AI hook scoring, animated subtitles, and full SEO metadata pack.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-zinc-950 text-zinc-100 antialiased selection:bg-purple-500/30 selection:text-purple-200">
        {children}
      </body>
    </html>
  );
}
