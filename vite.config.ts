import path from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import { defineConfig, loadEnv, type PluginOption } from 'vite';

const isAnalyze = process.env.ANALYZE === 'true';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const target = new URL(env.VITE_API_BASE_URL || 'http://localhost:8000').origin;
  return {
    plugins: [
      react(),
      tailwindcss(),
      ...(isAnalyze
        ? [
            visualizer({
              filename: 'stats.html',
              open: false,
              gzipSize: true,
              brotliSize: true,
            }) as PluginOption,
          ]
        : []),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
    server: {
      port: 5173,
      proxy: { '/api/v1/auth/session/': { target, changeOrigin: true } },
      open: false,
      strictPort: false,
    },
    preview: {
      port: 4173,
    },
    build: {
      sourcemap: false,
      target: 'es2022',
      chunkSizeWarningLimit: 800,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              // Only the framework is grouped. antd and recharts are left to per-route splitting:
              // forcing them into one chunk made every page, even login, download all of both.
              {
                name: 'vendor-react',
                test: /node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//,
              },
            ],
          },
        },
      },
    },
  };
});
