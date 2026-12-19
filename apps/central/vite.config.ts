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

export const NOME_DO_PLUGIN_SEM_MAPA = 'central:dependencias-sem-mapa-no-desenvolvimento';

export function semMapaDaDependencia(codigo: string, id: string): { code: string; map: { mappings: '' } } | null {
  if (!id.includes('/node_modules/.vite/deps/')) return null;
  return { code: codigo, map: { mappings: '' } };
}

export function dependenciasSemMapaNoDesenvolvimento(): Plugin {
  return {
    name: NOME_DO_PLUGIN_SEM_MAPA,
    apply: 'serve',
    enforce: 'post',
    transform: semMapaDaDependencia,
  };
}

export default defineConfig({
  define: {
    'import.meta.env.VITE_VERSAO_DO_APP': JSON.stringify(process.env['VERCEL_GIT_COMMIT_SHA'] ?? 'local'),
  },
  plugins: [
    validarAmbienteNaPartida(),
    react(),
    tailwindcss(),
    VitePWA(opcoesDoPwa),
    dependenciasSemMapaNoDesenvolvimento(),
  ],
  server: { port: PORTA_DE_DESENVOLVIMENTO, strictPort: true },
  preview: { port: PORTA_DA_PREVIA, strictPort: true },
  build: { rolldownOptions: { experimental: { chunkOptimization: false } } },
});
