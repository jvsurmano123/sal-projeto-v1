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
      // 'prompt': a versão nova espera e o usuário atualiza pelo aviso (src/lib/atualizacaoPwa.ts),
      // que só aparece sem registros esperando envio (src/lib/podeAtualizar.ts).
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
  build: {
    // Único chunk acima de 500 kB de propósito: `exceljs` (~900 kB), só baixado quando o usuário
    // exporta Excel. O limite sobe para 1000 kB para que QUALQUER outro chunk que passe de
    // 500 kB (ou o exceljs passar de 1 MB) volte a gerar aviso. Orçamento do bundle inicial:
    // scripts/verificar-bundle.mjs (`pnpm run verificar:bundle`).
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      output: {
        // Bibliotecas pesadas em chunks próprios e estáveis: um deploy de correção no app não
        // invalida o hash delas, e nenhuma entra no bundle inicial (só via import()).
        // `includeDependenciesRecursively: false` evita que o React e o helper de preload do Vite
        // (compartilhados) sejam puxados para dentro desses chunks, o que os tornaria
        // dependência estática do entry.
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'lib-exceljs', test: /node_modules[\\/]exceljs[\\/]/, priority: 40 },
            { name: 'lib-pdf', test: /node_modules[\\/](jspdf|jspdf-autotable)[\\/]/, priority: 30 },
            { name: 'lib-charts', test: /node_modules[\\/](recharts|d3-[a-z-]+|victory-vendor)[\\/]/, priority: 20 },
            { name: 'lib-leaflet', test: /node_modules[\\/](leaflet|react-leaflet|@react-leaflet)[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
