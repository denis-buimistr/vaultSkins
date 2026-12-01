import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const API = process.env.API_INTERNAL_URL ?? 'http://localhost:8080';

const nextConfig: NextConfig = {
  transpilePackages: ['@vault/shared'],
  poweredByHeader: false,
  // dev server is shared through Cloudflare quick tunnels / named tunnels
  allowedDevOrigins: ['*.trycloudflare.com', '*.workers.dev', '*.denisrune.workers.dev', 'vault.denisrune.workers.dev', ...(process.env.DEV_ORIGIN ? [process.env.DEV_ORIGIN] : [])],
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  // The browser talks to the API through this origin, so session + CSRF cookies are first-party.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default createNextIntlPlugin('./src/i18n/request.ts')(nextConfig);
