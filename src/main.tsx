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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
