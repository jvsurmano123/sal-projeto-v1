import type { ConexaoDoAparelho } from '@central/aplicacao';

export function criarConexaoDoNavegador(janela: Window): ConexaoDoAparelho {
  return {
    estaOnline: () => janela.navigator.onLine,
    observar: (aoMudar) => {
      janela.addEventListener('online', aoMudar);
      janela.addEventListener('offline', aoMudar);
      return () => {
        janela.removeEventListener('online', aoMudar);
        janela.removeEventListener('offline', aoMudar);
      };
    },
  };
}
