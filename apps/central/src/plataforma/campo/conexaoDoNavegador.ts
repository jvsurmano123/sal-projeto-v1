import type { ConexaoDoAparelho } from '@central/aplicacao';

const TIPO_DE_REDE_SEM_FIO = 'wifi';

function tipoDaRede(navegador: object): string | undefined {
  if (!('connection' in navegador)) return undefined;
  const conexao: unknown = navegador.connection;
  if (conexao === null || typeof conexao !== 'object' || !('type' in conexao)) return undefined;
  const tipo: unknown = conexao.type;
  return typeof tipo === 'string' ? tipo : undefined;
}

function estaEmWifi(janela: Window): boolean {
  const tipo = tipoDaRede(janela.navigator);
  if (tipo === undefined) return janela.navigator.onLine;
  return tipo === TIPO_DE_REDE_SEM_FIO;
}

export function criarConexaoDoNavegador(janela: Window): ConexaoDoAparelho {
  return {
    estaOnline: () => janela.navigator.onLine,
    estaEmWifi: () => estaEmWifi(janela),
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
