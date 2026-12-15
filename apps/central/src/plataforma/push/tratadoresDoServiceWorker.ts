import { ehDestinoInterno } from '@central/dominio';
export const TITULO_PADRAO_DO_PUSH = 'Central Máxima';
export const DESTINO_PADRAO_DO_PUSH = '/';

export type ConteudoDoPush = {
  readonly titulo: string;
  readonly texto: string;
  readonly destino: string;
  readonly etiqueta: string;
};

export type CargaDoPush = { readonly json: () => unknown } | null | undefined;

export type OpcoesDaNotificacao = {
  readonly body: string;
  readonly tag?: string;
  readonly data: { readonly destino: string };
};

export type RegistroQueMostra = {
  readonly showNotification: (titulo: string, opcoes: OpcoesDaNotificacao) => Promise<void>;
};

export type NotificacaoTocada = {
  readonly data: unknown;
  readonly close: () => void;
};

export type JanelaDoApp = {
  readonly url: string;
  readonly focus: () => Promise<unknown>;
  readonly navigate: (url: string) => Promise<unknown>;
};

export type ClientesDoServiceWorker = {
  readonly matchAll: (opcoes: {
    readonly type: 'window';
    readonly includeUncontrolled: boolean;
  }) => Promise<ReadonlyArray<JanelaDoApp>>;
  readonly openWindow: (url: string) => Promise<unknown>;
};

function texto(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() !== '' ? valor.trim() : null;
}

function campo(objeto: object, nome: string): unknown {
  const valor: unknown = Reflect.get(objeto, nome);
  return valor;
}

function lerJson(carga: CargaDoPush): unknown {
  if (carga === null || carga === undefined) return null;
  try {
    return carga.json();
  } catch {
    return null;
  }
}

export function lerConteudoDoPush(carga: CargaDoPush): ConteudoDoPush {
  const bruto = lerJson(carga);
  const objeto = typeof bruto === 'object' && bruto !== null ? bruto : {};
  const destino = texto(campo(objeto, 'destino'));
  return {
    titulo: texto(campo(objeto, 'titulo')) ?? TITULO_PADRAO_DO_PUSH,
    texto: texto(campo(objeto, 'texto')) ?? '',
    destino: destino !== null && ehDestinoInterno(destino) ? destino : DESTINO_PADRAO_DO_PUSH,
    etiqueta: texto(campo(objeto, 'etiqueta')) ?? '',
  };
}

export function mostrarNotificacaoDoPush(registro: RegistroQueMostra, carga: CargaDoPush): Promise<void> {
  const conteudo = lerConteudoDoPush(carga);
  return registro.showNotification(conteudo.titulo, {
    body: conteudo.texto,
    ...(conteudo.etiqueta === '' ? {} : { tag: conteudo.etiqueta }),
    data: { destino: conteudo.destino },
  });
}

export function destinoDaNotificacao(carga: unknown): string {
  if (typeof carga !== 'object' || carga === null) return DESTINO_PADRAO_DO_PUSH;
  const destino = texto(campo(carga, 'destino'));
  return destino !== null && ehDestinoInterno(destino) ? destino : DESTINO_PADRAO_DO_PUSH;
}

function mesmaOrigem(url: string, origem: string): boolean {
  try {
    return new URL(url).origin === origem;
  } catch {
    return false;
  }
}

export async function abrirDestinoDaNotificacao(
  notificacao: NotificacaoTocada,
  clientes: ClientesDoServiceWorker,
  origem: string,
): Promise<void> {
  notificacao.close();
  const resolvido = new URL(destinoDaNotificacao(notificacao.data), origem);
  const endereco = resolvido.origin === origem ? resolvido.href : new URL(DESTINO_PADRAO_DO_PUSH, origem).href;
  const janelas = await clientes.matchAll({ type: 'window', includeUncontrolled: true });
  const aberta = janelas.find((janela) => mesmaOrigem(janela.url, origem));
  if (aberta === undefined) {
    await clientes.openWindow(endereco);
    return;
  }
  await aberta.navigate(endereco);
  await aberta.focus();
}
