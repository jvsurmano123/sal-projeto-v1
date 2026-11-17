/**
 * Bootstrap da aplicação — Máxima Agronegócios (PWA Offline-First)
 *
 * Ciclo de vida do PWA (registerType 'prompt'):
 *   1. registerSW() registra o Service Worker via virtual:pwa-register
 *   2. onNeedRefresh → controle de src/lib/atualizacaoPwa.ts: mostra UM toast
 *      "Nova versão disponível" só quando não há registros pendentes de envio
 *      (src/lib/podeAtualizar.ts); reavalia no evento 'app:data-synced' e a cada 1 min
 *   3. "Atualizar" → reavalia pendências e chama updateSW(true) (SKIP_WAITING + reload)
 *   4. onRegisteredSW → registration.update() a cada 60 minutos
 *   5. Storage → pede persist() e captura o beforeinstallprompt
 *      (src/lib/instalacaoPwa.ts); o aviso visual é o <AvisoArmazenamento />
 *   6. Storage estimate → alerta no console se o uso passar de 80%
 *
 * Atalho global:
 *   window.__pwaUpdateSW() → força update imediato, sem checar pendências (dev/manual)
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './shared/styles/leaflet-protection.css'; // MUST be before index.css — Preflight overrides
import './index.css';
import App from './App.tsx';
import { registerSW } from 'virtual:pwa-register';
import { agendarVerificacaoDeUpdate, criarControleAtualizacaoPwa } from './lib/atualizacaoPwa';
import { iniciarCapturaDoPromptDeInstalacao, pedirArmazenamentoPersistente } from './lib/instalacaoPwa';

// =============================================================================
// REGISTRO DO SERVICE WORKER + ATUALIZAÇÃO (registerType 'prompt')
// =============================================================================

let updateSW: ((reloadPage?: boolean) => Promise<void>) | undefined;

const controleAtualizacao = criarControleAtualizacaoPwa({
  updateSW: (recarregar) => updateSW?.(recarregar) ?? Promise.resolve(),
});

if (typeof registerSW === 'function') {
  updateSW = registerSW({
    onNeedRefresh() {
      // SW novo em espera: o toast só aparece quando não houver pendências de envio.
      controleAtualizacao.novaVersaoDisponivel();
    },
    onOfflineReady() {
      console.log('[PWA] App pronto para funcionar offline');
    },
    onRegisteredSW(_urlDoSw, registro) {
      // Verificação periódica (60 min) com registration.update().
      // Não usar updateSW() aqui: no modo 'prompt' ele manda SKIP_WAITING.
      agendarVerificacaoDeUpdate(registro);
    },
  });
}

// =============================================================================
// ATALHO GLOBAL PARA FORÇAR UPDATE
// =============================================================================
// Troca de versão imediata, sem checar pendências (uso manual/dev).

window.__pwaUpdateSW = () => {
  if (updateSW) void updateSW(true);
};

// =============================================================================
// ARMAZENAMENTO PERSISTENTE + PROMPT DE INSTALAÇÃO
// =============================================================================
// O resultado do persist() é reaproveitado pelo <AvisoArmazenamento /> (App.tsx),
// que avisa quando o armazenamento não é persistente ou o app não está instalado.

iniciarCapturaDoPromptDeInstalacao();

pedirArmazenamentoPersistente().then((persistente) => {
  if (persistente !== null) {
    console.log('[PWA] Storage persistente:', persistente ? 'ATIVADO' : 'não garantido');
  }
});

if ('storage' in navigator && 'estimate' in navigator.storage) {
  navigator.storage.estimate().then((estimate) => {
    const used = estimate.usage || 0;
    const quota = estimate.quota || 0;
    const usedMB = (used / 1024 / 1024).toFixed(1);
    const quotaMB = (quota / 1024 / 1024).toFixed(1);
    console.log(`[PWA] Storage: ${usedMB}MB / ${quotaMB}MB (${((used / quota) * 100).toFixed(1)}%)`);
    if (quota > 0 && used / quota > 0.8) {
      console.warn('[PWA] Storage está com mais de 80% de uso. Considere sincronizar dados pendentes.');
    }
  }).catch(() => {});
}

// =============================================================================
// RENDER
// =============================================================================

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
