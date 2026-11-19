/**
 * Bootstrap da aplicação — Máxima Agronegócios (PWA Offline-First)
 *
 * Atualização do PWA (registerType: 'prompt', ver src/lib/atualizacaoPwa.ts):
 *   1. registerSW() registra o Service Worker via virtual:pwa-register
 *   2. onNeedRefresh   → versão nova baixada e esperando → mostra <PWAUpdateToast />
 *   3. "Atualizar"     → updateSW(true) envia SKIP_WAITING; ao assumir, a página recarrega
 *   4. Verificação     → registration.update() a cada hora, ao voltar para a frente e ao
 *                        voltar a internet (verificar NUNCA é chamar o updateSW: ele força a troca)
 *   5. O aviso só aparece sem registros esperando envio (src/lib/podeAtualizar.ts)
 *   6. Storage         → pede persistência; <AvisoArmazenamento /> avisa se negada ou
 *                        se o app não está instalado; alerta se uso > 80%
 *
 * Atalho global:
 *   window.__pwaUpdateSW() → aplica a versão nova que estiver esperando
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './shared/styles/leaflet-protection.css'; // MUST be before index.css — Preflight overrides
import './index.css';
import App from './App.tsx';
import { registerSW } from 'virtual:pwa-register';
import {
  agendarVerificacoes,
  aplicarAtualizacao,
  definirAplicador,
  definirRegistro,
  marcarAtualizacaoDisponivel,
} from './lib/atualizacaoPwa';
import { iniciarCapturaDoPromptDeInstalacao, pedirArmazenamentoPersistente } from './lib/instalacaoPwa';
import { iniciarMonitorSw, registrarErroSw } from './lib/estadoServiceWorker';

// =============================================================================
// REGISTRO DO SERVICE WORKER
// =============================================================================

if (typeof registerSW === 'function') {
  const updateSW = registerSW({
    // Falha ao registrar o service worker: aviso visível + erro guardado (issue #9).
    onRegisterError(erro) {
      registrarErroSw(erro, 'registro');
    },
    onNeedRefresh() {
      marcarAtualizacaoDisponivel();
    },
    onOfflineReady() {
      console.log('[PWA] App pronto para funcionar offline');
    },
    onRegisteredSW(_swUrl, registro) {
      if (registro) {
        definirRegistro(registro);
        agendarVerificacoes(registro);
      }
    },
  });
  definirAplicador(updateSW);
  iniciarMonitorSw(typeof navigator !== 'undefined' ? navigator.serviceWorker : undefined);
}

window.__pwaUpdateSW = () => {
  void aplicarAtualizacao();
};

// =============================================================================
// STORAGE MONITORING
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
