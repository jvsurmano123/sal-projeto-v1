/**
 * Bootstrap da aplicação — Máxima Agronegócios (PWA Offline-First)
 *
 * Atualização do PWA (registerType: 'prompt', ver src/lib/atualizacaoPwa.ts):
 *   1. registerSW() registra o Service Worker via virtual:pwa-register
 *   2. onNeedRefresh   → versão nova baixada e esperando → mostra <PWAUpdateToast />
 *   3. "Atualizar"     → updateSW(true) envia SKIP_WAITING; ao assumir, a página recarrega
 *   4. Verificação     → registration.update() a cada hora, ao voltar para a frente e ao
 *                        voltar a internet (verificar NUNCA é chamar o updateSW: ele força a troca)
 *   5. Storage monitor → monitora uso de storage e alerta se > 80%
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
  marcarAtualizacaoDisponivel,
} from './lib/atualizacaoPwa';

// =============================================================================
// REGISTRO DO SERVICE WORKER
// =============================================================================

if (typeof registerSW === 'function') {
  const updateSW = registerSW({
    onNeedRefresh() {
      marcarAtualizacaoDisponivel();
    },
    onOfflineReady() {
      console.log('[PWA] App pronto para funcionar offline');
    },
    onRegisteredSW(_swUrl, registro) {
      if (registro) agendarVerificacoes(registro);
    },
  });
  definirAplicador(updateSW);
}

window.__pwaUpdateSW = () => {
  void aplicarAtualizacao();
};

// =============================================================================
// STORAGE MONITORING
// =============================================================================

if ('storage' in navigator && 'persist' in navigator.storage) {
  navigator.storage.persist().then((persistent) => {
    console.log('[PWA] Storage persistente:', persistent ? 'ATIVADO' : 'não garantido');
  }).catch(() => {});
}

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
