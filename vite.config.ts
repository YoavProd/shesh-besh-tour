/// <reference types="vitest" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => ({
  // Relative base so the build works on GitHub Pages under /<repo>/
  base: './',
  plugins: [
    preact(),
    // Native (Capacitor) builds ship the files in the app bundle: no service worker or manifest.
    mode !== 'native' && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-180.png'],
      manifest: {
        name: 'Shesh Besh Tour',
        short_name: 'Shesh Besh',
        description: 'Offline backgammon career: beat bots, win coins, take championships.',
        theme_color: '#3b2314',
        background_color: '#1d120b',
        display: 'standalone',
        orientation: 'any',
        start_url: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      // .bin = GNU Backgammon's neural-net weights, cached so hints work offline.
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true, globPatterns: ['**/*.{js,css,html,svg,png,bin,woff2}'],
        // The link-preview image is only fetched by WhatsApp and other link previews, never by the app.
        globIgnores: ['og-table.png'] },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
}));
