import type { InscricaoNoNavegador, NavegadorDoPush, PermissaoDoAparelho } from './avisoNoAparelho.ts';

const APARELHO_DA_APPLE = /iPad|iPhone|iPod/;

export type JanelaDoPush = Window & typeof globalThis;

function ehAparelhoDaApple(janela: JanelaDoPush): boolean {
  const { userAgent, maxTouchPoints } = janela.navigator;
  return APARELHO_DA_APPLE.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1);
}

function estaInstalado(janela: JanelaDoPush): boolean {
  const modoApp = typeof janela.matchMedia === 'function' && janela.matchMedia('(display-mode: standalone)').matches;
  return modoApp || ('standalone' in janela.navigator && janela.navigator.standalone === true);
}

function temSuporte(janela: JanelaDoPush): boolean {
  return 'serviceWorker' in janela.navigator && 'PushManager' in janela && 'Notification' in janela;
}

function permissaoDe(valor: NotificationPermission): PermissaoDoAparelho {
  return valor;
}

function inscricaoDe(inscricao: PushSubscription): InscricaoNoNavegador {
  const chaves = inscricao.toJSON().keys ?? {};
  return {
    endpoint: inscricao.endpoint,
    p256dh: chaves['p256dh'] ?? '',
    auth: chaves['auth'] ?? '',
    cancelar: () => inscricao.unsubscribe(),
  };
}

async function registroDoApp(janela: JanelaDoPush): Promise<ServiceWorkerRegistration | undefined> {
  if (!temSuporte(janela)) return undefined;
  return janela.navigator.serviceWorker.getRegistration();
}

export function criarNavegadorDoPush(janela: JanelaDoPush): NavegadorDoPush {
  return {
    ehIphoneSemInstalar: () => ehAparelhoDaApple(janela) && !estaInstalado(janela),
    temSuporte: () => temSuporte(janela),
    permissao: () => permissaoDe(janela.Notification.permission),
    pedirPermissao: async () => permissaoDe(await janela.Notification.requestPermission()),
    inscricaoAtual: async () => {
      const registro = await registroDoApp(janela);
      const inscricao = await registro?.pushManager.getSubscription();
      return inscricao === null || inscricao === undefined ? null : inscricaoDe(inscricao);
    },
    inscrever: async (chavePublica) => {
      const registro = await registroDoApp(janela);
      if (registro === undefined) throw new Error('o service worker da Central não está registrado');
      const inscricao = await registro.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: new Uint8Array(chavePublica),
      });
      return inscricaoDe(inscricao);
    },
  };
}
