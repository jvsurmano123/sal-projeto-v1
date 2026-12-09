import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

export async function apertarEscQuandoODialogoAparece(desenhar: () => ReactElement): Promise<void> {
  const caixa = document.createElement('div');
  document.body.appendChild(caixa);
  const raiz = createRoot(caixa);
  const ambienteAnterior = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    const apareceu = new Promise<void>((resolver) => {
      const observador = new MutationObserver(() => {
        if (caixa.querySelector('[role="dialog"]') === null) return;
        observador.disconnect();
        const alvo = document.activeElement ?? document;
        alvo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        resolver();
      });
      observador.observe(caixa, { childList: true, subtree: true });
    });
    raiz.render(desenhar());
    await apareceu;
  } finally {
    raiz.unmount();
    caixa.remove();
    globalThis.IS_REACT_ACT_ENVIRONMENT = ambienteAnterior;
  }
}
