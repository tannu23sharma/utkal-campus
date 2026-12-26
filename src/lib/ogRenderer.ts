import React from 'react';
import { ImageResponse } from 'next/og';

const AVATAR_COLORS = [
  '#e11d48',
  '#db2777',
  '#c026d3',
  '#9333ea',
  '#7c3aed',
  '#4f46e5',
  '#2563eb',
  '#0284c7',
  '#0891b2',
  '#0d9488',
  '#059669',
  '#d97706',
  '#ea580c',
  '#dc2626',
];

let cachedDefaultPng: Uint8Array | null = null;

function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function twoLetterInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'US';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function renderOgImage(opts: {
  title: string;
  subtitle?: string | null;
  avatarName?: string | null;
  avatarUrl?: string | null;
  titleSize?: number;
}): ImageResponse {
  const titleSize = opts.titleSize || 54;
  const hasAvatar = Boolean(opts.avatarName && opts.avatarName.trim());
  const avatarName = opts.avatarName?.trim() || '';

  const avatarNode = hasAvatar
    ? React.createElement(
        'div',
        {
          style: {
            width: '128px',
            height: '128px',
            borderRadius: '64px',
            backgroundColor: avatarColor(avatarName),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            fontSize: '46px',
            fontWeight: 700,
            marginRight: '40px',
            overflow: 'hidden',
            flexShrink: 0,
          },
        },
        opts.avatarUrl && opts.avatarUrl.startsWith('https://')
          ? React.createElement('img', {
              src: opts.avatarUrl,
              alt: avatarName,
              width: 128,
              height: 128,
              style: { objectFit: 'cover', width: '128px', height: '128px' },
            })
          : twoLetterInitials(avatarName)
      )
    : null;

  const textNode = React.createElement(
    'div',
    {
      style: {
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        maxWidth: hasAvatar ? '808px' : '976px',
      },
    },
    React.createElement(
      'div',
      {
        style: {
          color: '#f8fafc',
          fontSize: `${titleSize}px`,
          fontWeight: 700,
          lineHeight: 1.24,
          marginBottom: opts.subtitle ? '20px' : '0px',
        },
      },
      opts.title
    ),
    opts.subtitle
      ? React.createElement(
          'div',
          {
            style: {
              color: '#94a3b8',
              fontSize: '28px',
              fontWeight: 400,
              lineHeight: 1.35,
            },
          },
          opts.subtitle
        )
      : null
  );

  const root = React.createElement(
    'div',
    {
      style: {
        width: '1200px',
        height: '630px',
        backgroundColor: '#020617',
        display: 'flex',
        alignItems: 'center',
        paddingLeft: '112px',
        paddingRight: '112px',
        fontFamily: 'sans-serif',
      },
    },
    avatarNode,
    textNode
  );

  return new ImageResponse(root, {
    width: 1200,
    height: 630,
    headers: {
      'Cache-Control': 'public, max-age=300',
    },
  });
}

export async function renderDefaultOgImage(): Promise<Response> {
  if (cachedDefaultPng) {
    return new Response(Buffer.from(cachedDefaultPng), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=300',
      },
    });
  }
  const img = renderOgImage({
    title: 'Utkal Campus',
    subtitle:
      'Campus announcements, discussions, study resources, and lost & found.',
    titleSize: 58,
  });
  const ab = await img.arrayBuffer();
  cachedDefaultPng = new Uint8Array(ab);
  return new Response(Buffer.from(cachedDefaultPng), {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
