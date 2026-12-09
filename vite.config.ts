import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const base = env.VITE_BASE_PATH || '/';

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg'],
        manifest: {
          name: 'Okama Designer — Estudio de Mostacillas',
          short_name: 'Okama Designer',
          description:
            'Diseña patrones de bisutería en mostacillas con medidas reales, numeración clara y listo para imprimir.',
          theme_color: '#8C4A2F',
          background_color: '#FAF6F0',
          display: 'standalone',
          lang: 'es',
          start_url: base,
          scope: base,
          icons: [
            {
              src: 'favicon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any maskable',
            },
          ],
        },
      }),
    ],
  };
});
