import type { Metadata } from 'next';
import AppProviders from '@/components/AppProviders';
import './globals.css';

const googleSiteVerification = process.env.GOOGLE_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || 'http://localhost:3000'),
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

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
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
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
