import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import process from 'node:process';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA, type VitePWAOptions } from 'vite-plugin-pwa';
import { lerAmbiente } from './src/app/ambiente.ts';

export const PORTA_DE_DESENVOLVIMENTO = Number(process.env['CENTRAL_PORTA_DESENVOLVIMENTO'] ?? 5180);
export const PORTA_DA_PREVIA = Number(process.env['CENTRAL_PORTA_PREVIA'] ?? 5181);

export const opcoesDoPwa = {
  registerType: 'autoUpdate',
  injectRegister: 'script-defer',
  strategies: 'injectManifest',
  srcDir: 'src',
  filename: 'sw.ts',
  injectManifest: {
    globPatterns: ['**/*.{js,css,html}'],
  },
  manifest: {
    id: '/',
    name: 'Central Máxima',
    short_name: 'Central',
    lang: 'pt-BR',
    start_url: '/',
    display: 'standalone',
  },
} satisfies Partial<VitePWAOptions>;

function validarAmbienteNaPartida(): Plugin {
  return {
    name: 'central:validar-ambiente',
    configResolved(configuracao) {
      lerAmbiente(configuracao.env);
    },
  };
}

export default defineConfig({
  define: {
    'import.meta.env.VITE_VERSAO_DO_APP': JSON.stringify(process.env['VERCEL_GIT_COMMIT_SHA'] ?? 'local'),
  },
  plugins: [validarAmbienteNaPartida(), react(), tailwindcss(), VitePWA(opcoesDoPwa)],
  server: {
    port: PORTA_DE_DESENVOLVIMENTO,
    strictPort: true,
    warmup: { clientFiles: ['./src/main.tsx'] },
  },
  optimizeDeps: { include: ['lucide-react', 'react-dom', 'react-dom/client'] },
  preview: { port: PORTA_DA_PREVIA, strictPort: true },
  build: { rolldownOptions: { experimental: { chunkOptimization: false } } },
});
