/// <reference types="vitest" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative base so the build works on GitHub Pages under /<repo>/
  base: './',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Shesh Besh Tour',
        short_name: 'Shesh Besh',
        description: 'Offline backgammon career: beat bots, win coins, take championships.',
        theme_color: '#3b2314',
        background_color: '#1d120b',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg}'] },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
});
