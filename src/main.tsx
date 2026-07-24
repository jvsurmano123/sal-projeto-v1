/**
 * Bootstrap da aplicação — Máxima Agronegócios (PWA Offline-First)
 *
 * Ciclo de vida do PWA:
 *   1. registerSW() registra o Service Worker via virtual:pwa-register
 *   2. onNeedRefresh   → dispara evento 'pwa-update-available'
 *   3. Window listener  → captura o evento e exibe toast com botão "Atualizar"
 *   4. updateSW(true)   → chama skipWaiting + reload da página
 *   5. Periodic check   → verifica updates a cada 60 minutos
 *   6. Storage monitor  → monitora uso de storage e alerta se > 80%
 *
 * Atalho global:
 *   window.__pwaUpdateSW() → força update imediato (útil para dev/botões manuais)
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './shared/styles/leaflet-protection.css'; // MUST be before index.css — Preflight overrides
import './index.css';
import App from './App.tsx';
import { registerSW } from 'virtual:pwa-register';

// =============================================================================
// REGISTRO DO SERVICE WORKER
// =============================================================================

let updateSW: ((reloadPage?: boolean) => Promise<void>) | undefined;

if (typeof registerSW === 'function') {
  updateSW = registerSW({
    onNeedRefresh() {
      // Dispara evento global para que qualquer listener possa reagir
      window.dispatchEvent(new CustomEvent('pwa-update-available'));
    },
    onOfflineReady() {
      console.log('[PWA] App pronto para funcionar offline');
    },
  });
}

// =============================================================================
// ATALHO GLOBAL PARA FORÇAR UPDATE
// =============================================================================

window.__pwaUpdateSW = () => {
  if (updateSW) updateSW(true);
};

// =============================================================================
// LISTENER GLOBAL — toast de "Nova versão disponível"
// =============================================================================
// Ouve o evento 'pwa-update-available' disparado pelo onNeedRefresh.
// Exibe um toast via sonner com botão "Atualizar" que chama updateSW(true).
// Import dinâmico para não bloquear o bootstrap da aplicação.

window.addEventListener('pwa-update-available', () => {
  import('sonner').then(({ toast }) => {
    toast('Nova versão disponível!', {
      description: 'Atualize para receber as melhorias mais recentes.',
      action: {
        label: 'Atualizar',
        onClick: () => updateSW?.(true),
      },
      duration: Infinity, // Toast persiste até o usuário interagir
    });
  });
});

// =============================================================================
// VERIFICAÇÃO PERIÓDICA DE UPDATE (60 minutos)
// =============================================================================
// Chama updateSW() sem argumentos para triggerar uma verificação de update
// no Service Worker sem fazer reload automático.

const UPDATE_CHECK_INTERVAL = 60 * 60 * 1000; // 1 hora

setInterval(() => {
  if (updateSW) {
    updateSW(); // Triggera verificação sem reload
  }
}, UPDATE_CHECK_INTERVAL);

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
