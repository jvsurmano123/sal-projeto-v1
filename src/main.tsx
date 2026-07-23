import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './shared/styles/leaflet-protection.css' // MUST be before index.css — Preflight overrides
import './index.css'
import App from './App.tsx'
import { registerSW } from 'virtual:pwa-register'

let updateSW: ((reloadPage?: boolean) => Promise<void>) | undefined;

if (typeof registerSW === 'function') {
  updateSW = registerSW({
    onNeedRefresh() {
      window.dispatchEvent(new CustomEvent('pwa-update-available'));
    },
    onOfflineReady() {
      console.log('App pronto para funcionar offline');
    },
  });
}

window.__pwaUpdateSW = () => {
  if (updateSW) updateSW(true);
};

if ('storage' in navigator && 'persist' in navigator.storage) {
  navigator.storage.persist().then((persistent) => {
    console.log('Storage persistente:', persistent ? 'ATIVADO' : 'nao garantido');
  }).catch(() => {});
}

if ('storage' in navigator && 'estimate' in navigator.storage) {
  navigator.storage.estimate().then((estimate) => {
    const used = estimate.usage || 0;
    const quota = estimate.quota || 0;
    const usedMB = (used / 1024 / 1024).toFixed(1);
    const quotaMB = (quota / 1024 / 1024).toFixed(1);
    console.log(`Storage: ${usedMB}MB / ${quotaMB}MB (${((used / quota) * 100).toFixed(1)}%)`);
    if (quota > 0 && used / quota > 0.8) {
      console.warn('Storage esta com mais de 80% de uso. Considere sincronizar dados pendentes.');
    }
  }).catch(() => {});
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
