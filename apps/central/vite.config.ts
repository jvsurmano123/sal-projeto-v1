import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA, type VitePWAOptions } from 'vite-plugin-pwa';

export const PORTA_DE_DESENVOLVIMENTO = Number(process.env['CENTRAL_PORTA_DESENVOLVIMENTO'] ?? 5180);
export const PORTA_DA_PREVIA = Number(process.env['CENTRAL_PORTA_PREVIA'] ?? 5181);

export const opcoesDoPwa = {
  registerType: 'autoUpdate',
  injectRegister: 'script-defer',
  workbox: {
    globPatterns: ['**/*.{js,css,html}'],
    navigateFallback: 'index.html',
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

export default defineConfig({
  plugins: [react(), tailwindcss(), VitePWA(opcoesDoPwa)],
  server: { port: PORTA_DE_DESENVOLVIMENTO, strictPort: true },
  preview: { port: PORTA_DA_PREVIA, strictPort: true },
});
