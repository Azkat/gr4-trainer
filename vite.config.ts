import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
// @ts-expect-error 素の ESM（型なし）
import { assetManifestPlugin } from './scripts/lib/asset-manifest.mjs';

// GitHub Pages のサブパス。BASE_PATH で上書きできる（例: BASE_PATH=/ npm run build）
export default defineConfig(({ command, isPreview }) => {
  const base = process.env.BASE_PATH ?? (command === 'build' || isPreview ? '/gr4-trainer/' : '/');
  return {
    base,
    plugins: [
      react(),
      assetManifestPlugin(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeManifestIcons: false, // アイコンは globPatterns で入る（二重登録を避ける）
        manifest: {
          name: 'GR IV トレーナー（非公式）',
          short_name: 'GRトレーナー',
          description: 'RICOH GR IV の撮影判断と操作を覚える個人用の学習アプリ（非公式）',
          lang: 'ja',
          display: 'standalone',
          orientation: 'any',
          background_color: '#000000',
          theme_color: '#000000',
          start_url: base,
          scope: base,
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // アプリ本体だけを precache。data/ img/ lab/ はアプリが一括保存する（content-sw.js が配信）
          globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
          globIgnores: ['data/**', 'img/**', 'lab/**', 'asset-manifest.json'],
          importScripts: ['content-sw.js'],
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        },
        devOptions: { enabled: false },
      }),
    ],
    test: {
      environment: 'node',
      include: ['tests/**/*.test.ts'],
    },
  };
});
