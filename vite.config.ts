import path from "path"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import dyadComponentTagger from '@dyad-sh/react-vite-component-tagger';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [
    tailwindcss(),
    // O tagger do Dyad injeta atributos de depuração nos componentes: só no `vite dev`.
    ...(command === 'serve' ? [dyadComponentTagger()] : []),
    react(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      // 'prompt': o SW novo fica esperando até o usuário tocar em "Atualizar".
      // O app só oferece a troca quando não há registros pendentes de envio
      // (src/lib/atualizacaoPwa.ts). Com 'autoUpdate' o onNeedRefresh nunca
      // disparava e o sw.ts (que só pula a espera com SKIP_WAITING) não atualizava.
      registerType: 'prompt',
      injectManifest: {
        maximumFileSizeToCacheInBytes: 10000000,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },
      devOptions: {
        enabled: true,
        type: 'module',
        // Em dev o plugin troca o __WB_MANIFEST por [{ url: 'index.html' }].
        // Sem isso o createHandlerBoundToURL('/index.html') do sw.ts lança
        // `non-precached-url` e o SW de dev nem instala.
        navigateFallback: 'index.html',
      },
      includeAssets: ['apple-touch-icon.png', 'favicon.svg'],
      manifest: {
        id: '/',
        name: 'Máxima Agronegócios',
        short_name: 'Máxima',
        description: 'Gestão Inteligente Pecuária',
        lang: 'pt-BR',
        theme_color: '#fafaf5',
        background_color: '#fafaf5',
        display: 'standalone',
        start_url: '/',
        orientation: 'any',
        categories: ['business', 'productivity'],
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable any'
          }
        ],
        shortcuts: [
          {
            name: 'Modo Campo',
            short_name: 'Campo',
            url: '/campo',
            icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }]
          },
          {
            name: 'Histórico',
            short_name: 'Histórico',
            url: '/historico',
            icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }]
          }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
