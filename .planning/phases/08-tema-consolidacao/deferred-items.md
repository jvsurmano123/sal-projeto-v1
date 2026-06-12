# Deferred Items — Phase 08: Tema + Consolidação

Itens descobertos durante execução que estão fora do escopo dos planos atuais.

## Descobertas Out-of-Scope

### 1. PWA Service Worker: chunk excede limite de precache
- **Descoberto em:** Plano 08-02, Task 2 (validação `npm run build`)
- **Descrição:** O Service Worker build (`vite-plugin-pwa`) falha com erro `injectManifest.maximumFileSizeToCacheInBytes` porque o chunk principal `assets/index-DvXvjaZG.js` tem 2.11 MB, excedendo o limite padrão de 2 MB
- **Impacto:** Chunk principal não é precached offline. O app ainda funciona com cache runtime do Workbox, mas o primeiro load offline pode falhar para este chunk
- **Pré-existente:** Sim — chunk grande já existia antes do Plano 08-02
- **Correção sugerida:** Aumentar `maximumFileSizeToCacheInBytes` no `vite.config.ts` no plugin `VitePWA`, ou investigar code splitting para reduzir o tamanho do chunk
- **Status:** Não corrigido — fora do escopo da Fase 8
