import { useSyncExternalStore } from 'react';

const CONSULTA_DO_CELULAR = '(max-width: 767px)';

export type Tela = 'celular' | 'pc';

function consultar(): MediaQueryList | undefined {
  return typeof window.matchMedia === 'function' ? window.matchMedia(CONSULTA_DO_CELULAR) : undefined;
}

function assinar(aoMudar: () => void) {
  const consulta = consultar();
  consulta?.addEventListener('change', aoMudar);
  return () => consulta?.removeEventListener('change', aoMudar);
}

function telaAtual(): Tela {
  return consultar()?.matches === true ? 'celular' : 'pc';
}

export function useTela(): Tela {
  return useSyncExternalStore(assinar, telaAtual, () => 'pc');
}
