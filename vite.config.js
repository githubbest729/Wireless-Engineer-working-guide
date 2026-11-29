import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves this project from a sub-directory, so every asset,
// the manifest and the service worker must be rooted at this base path.
const BASE = '/Wireless-Engineer-working-guide/';

export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    VitePWA({
      // "prompt" = a new service worker waits until the user clicks "Update".
      // This guarantees an update never reloads the page mid-edit.
      registerType: 'prompt',
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        name: 'Wireless Engineer Working Guide',
        short_name: 'WE Guide',
        description: 'Offline engineering companion for wireless deployment, cutover support and validation.',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'any',
        background_color: '#0b1730',
        theme_color: '#0b1730',
        categories: ['productivity', 'utilities'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the whole app shell so it works offline after first load.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        navigateFallback: BASE + 'index.html',
        cleanupOutdatedCaches: true,
        // No skipWaiting: the waiting worker activates only when the user accepts.
      },
    }),
  ],
});
