import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from "@tailwindcss/vite";

const BOT_UA_REGEX = /Twitterbot|facebookexternalhit|WhatsApp|Slackbot|Discordbot|TelegramBot|LinkedInBot|Googlebot/i;

function attachOgCrawlerMiddleware(middlewares) {
  middlewares.use(async (req, res, next) => {
    const ua = req.headers['user-agent'] || '';
    const url = req.url || '/';
    if (
      req.method === 'GET' &&
      BOT_UA_REGEX.test(ua) &&
      !url.startsWith('/api/') &&
      !url.startsWith('/assets/') &&
      !url.startsWith('/uploads/') &&
      !url.includes('.')
    ) {
      try {
        const proto = req.headers['x-forwarded-proto'] || 'http';
        const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:6000';
        const upstream = await fetch(
          `http://localhost:8080/api/og/share?path=${encodeURIComponent(url)}`,
          {
            headers: {
              'X-Forwarded-Proto': String(proto),
              'X-Forwarded-Host': String(host),
            },
          }
        );
        if (upstream.ok) {
          const html = await upstream.text();
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(html);
          return;
        }
      } catch {
      }
    }
    next();
  });
}

function ogCrawlerPlugin() {
  return {
    name: 'utkal-og-crawler',
    configureServer(server) {
      attachOgCrawlerMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachOgCrawlerMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), ogCrawlerPlugin()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        headers: {
          origin: 'http://localhost:5173',
        },
      },
      '/uploads': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/auth/v1': {
        target: 'http://127.0.0.1:54328',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/auth\/v1/, ''),
      },
      '/storage/v1': {
        target: 'http://127.0.0.1:54321',
        changeOrigin: true,
      },
    },
  },
  preview: {
    allowedHosts: ['.trycloudflare.com', 'k9x4m2p7q8v3n6t1w5z8b2d4f6h7j9.kulesika.in'],
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        headers: {
          origin: 'http://localhost:5173',
        },
      },
      '/uploads': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/auth/v1': {
        target: 'http://127.0.0.1:54328',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/auth\/v1/, ''),
      },
      '/storage/v1': {
        target: 'http://127.0.0.1:54321',
        changeOrigin: true,
      },
    },
  },
})
