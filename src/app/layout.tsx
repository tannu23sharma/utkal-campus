import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import AppProviders from '@/components/AppProviders';
import OfflineBanner from '@/components/OfflineBanner';
import './globals.css';

const googleSiteVerification = process.env.GOOGLE_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: process.env.APP_URL ? new URL(process.env.APP_URL) : undefined,
  ...(googleSiteVerification
    ? { verification: { google: googleSiteVerification } }
    : {}),
  title: 'Utkal Campus',
  description:
    'Campus announcements, discussions, shared study notes, and lost & found at Utkal University.',
  openGraph: {
    siteName: 'Utkal Campus',
    type: 'website',
    title: 'Utkal Campus',
    description:
      'Campus announcements, discussions, shared study notes, and lost & found at Utkal University.',
    images: ['/api/og/default.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Utkal Campus',
    description:
      'Campus announcements, discussions, shared study notes, and lost & found at Utkal University.',
    images: ['/api/og/default.png'],
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const savedTheme = cookieStore.get('theme')?.value;
  const isDark = savedTheme === 'dark';

  return (
    <html
      lang="en"
      className={isDark ? 'dark' : undefined}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');if(!t){var m=document.cookie.match(/(?:^|; )theme=(light|dark|device)/);if(m)t=m[1];}if(t!=='light'&&t!=='dark'&&t!=='device')t='device';var dark=t==='dark'||(t==='device'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',dark);document.cookie='theme='+t+'; Path=/; Max-Age=31536000; SameSite=Lax';}catch(e){}})();`,
          }}
        />
        <link rel="icon" type="image/png" href="/favicon-96x96.png" sizes="96x96" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="shortcut icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <meta name="apple-mobile-web-app-title" content="Utkal Campus" />
        <link rel="manifest" href="/site.webmanifest" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1.0, interactive-widget=resizes-content"
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600;1,700&family=JetBrains+Mono:wght@400;500;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <OfflineBanner />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
