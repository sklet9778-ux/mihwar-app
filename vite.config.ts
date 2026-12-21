import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: { rollupOptions: { output: { manualChunks: (id) => { if (id.includes('node_modules')) { const p = id.split('node_modules/')[1].split('/'); return 'vendor-' + (p[0].startsWith('@') ? p[0].slice(1) + '-' + p[1] : p[0]); } } } } },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'مِحْوَر', short_name: 'مِحْوَر', lang: 'ar', dir: 'rtl',
        start_url: './', scope: './', display: 'standalone',
        background_color: '#F6F0E9', theme_color: '#F6F0E9',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        importScripts: ['push-sw.js'],
        globPatterns: ['**/*.{js,css,html,woff2,png,svg}'],
        navigateFallback: 'index.html',
        // New cacheId invalidates the stale precache stuck on devices;
        // skipWaiting/clientsClaim make a fresh deploy take over at once.
        cacheId: 'mihwar-v3',
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
