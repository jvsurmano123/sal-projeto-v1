import type { ContextoDoErro, RastreadorDeErros } from '@central/aplicacao';
import type { Breadcrumb, ErrorEvent, Event, User } from '@sentry/deno';

export type ModuloDoSentry = typeof import('@sentry/deno');

type RequisicaoDoSentry = NonNullable<Event['request']>;

export type OpcoesDoRastreioDoSentry = {
  readonly dsn?: string;
  readonly ambiente: 'homologacao' | 'producao';
  readonly versao: string;
  readonly carregarSdk?: () => Promise<ModuloDoSentry>;
};

const BASE_DAS_URLS_RELATIVAS = 'https://central.local';
const CHAVES_DE_URL_NA_MIGALHA = ['url', 'from', 'to'];
const CATEGORIAS_COM_MENSAGEM_SENSIVEL = ['navigation', 'fetch', 'xhr'];
const SEGMENTO_DO_CONVITE = /\/convite\/[^/]+/;
const TEMPO_DE_ESPERA_DO_ENVIO_EM_MS = 2000;

export const rastreadorNulo: RastreadorDeErros = {
  capturar: () => Promise.resolve(undefined),
};

export function criarRastreioDoSentry(opcoes: OpcoesDoRastreioDoSentry): RastreadorDeErros {
  if (opcoes.dsn === undefined) return rastreadorNulo;
  const sdk = (opcoes.carregarSdk ?? carregarSdkDoSentry)().then((Sentry) => {
    Sentry.init({
      dsn: opcoes.dsn,
      environment: opcoes.ambiente,
      release: opcoes.versao,
      sendDefaultPii: false,
      beforeSend: (evento) => limparEventoDeErro(evento),
      beforeBreadcrumb: (migalha) => (migalha.category === 'console' ? null : limparMigalha(migalha)),
    });
    return Sentry;
  });
  return {
    capturar: async (erro, contexto) => {
      const Sentry = await sdk.catch(() => undefined);
      if (Sentry === undefined) return undefined;
      const id = Sentry.captureException(erro, opcoesDaCaptura(contexto));
      await Sentry.flush(TEMPO_DE_ESPERA_DO_ENVIO_EM_MS).catch(() => false);
      return id;
    },
  };
}

export function limparEventoDeErro<Evento extends ErrorEvent>(evento: Evento): Evento {
  const limpo = { ...evento };
  const usuario = somenteId(limpo.user);
  if (usuario === undefined) delete limpo.user;
  else limpo.user = usuario;
  const requisicao = semCorpoDaRequisicao(limpo.request);
  if (requisicao === undefined) delete limpo.request;
  else limpo.request = requisicao;
  const migalhas = semMigalhasDeConsole(limpo.breadcrumbs);
  if (migalhas === undefined) delete limpo.breadcrumbs;
  else limpo.breadcrumbs = migalhas;
  return limpo;
}

export function limparUrl(url: string): string {
  try {
    const lida = new URL(url, BASE_DAS_URLS_RELATIVAS);
    const caminho = lida.pathname.replace(SEGMENTO_DO_CONVITE, '/convite/[codigo]');
    return lida.origin === BASE_DAS_URLS_RELATIVAS ? caminho : `${lida.origin}${caminho}`;
  } catch {
    return '[url]';
  }
}

export function limparMigalha(migalha: Breadcrumb): Breadcrumb {
  const limpa: Breadcrumb = { ...migalha };
  const valores = limparDadosDaMigalha(limpa.data);
  if (valores === undefined) delete limpa.data;
  else limpa.data = valores;
  if (limpa.category !== undefined && CATEGORIAS_COM_MENSAGEM_SENSIVEL.includes(limpa.category)) delete limpa.message;
  return limpa;
}

function limparDadosDaMigalha(valores: Readonly<Record<string, unknown>> | undefined) {
  if (valores === undefined) return undefined;
  const limpos: Record<string, unknown> = {};
  for (const [chave, valor] of Object.entries(valores)) {
    limpos[chave] = CHAVES_DE_URL_NA_MIGALHA.includes(chave) && typeof valor === 'string' ? limparUrl(valor) : valor;
  }
  return limpos;
}

function semMigalhasDeConsole(migalhas: ReadonlyArray<Breadcrumb> | undefined): Breadcrumb[] | undefined {
  if (migalhas === undefined) return undefined;
  return migalhas.filter((migalha) => migalha.category !== 'console').map((migalha) => limparMigalha(migalha));
}

function somenteId(usuario: User | undefined): User | undefined {
  if (usuario?.id === undefined) return undefined;
  return { id: usuario.id };
}

function semCorpoDaRequisicao(requisicao: RequisicaoDoSentry | undefined): RequisicaoDoSentry | undefined {
  if (requisicao === undefined) return undefined;
  return {
    ...(requisicao.url === undefined ? {} : { url: limparUrl(requisicao.url) }),
    ...(requisicao.method === undefined ? {} : { method: requisicao.method }),
  };
}

function opcoesDaCaptura(contexto: ContextoDoErro | undefined) {
  return {
    tags: etiquetas(contexto),
    ...(contexto?.usuarioId === undefined ? {} : { user: { id: contexto.usuarioId } }),
  };
}

function etiquetas(contexto: ContextoDoErro | undefined): Readonly<Record<string, string>> {
  return {
    ...(contexto?.funcao === undefined ? {} : { funcao: contexto.funcao }),
    ...(contexto?.requisicaoId === undefined ? {} : { requisicao_id: contexto.requisicaoId }),
    ...(contexto?.fazendaId === undefined ? {} : { fazenda_id: contexto.fazendaId }),
  };
}

const carregarSdkDoSentry: () => Promise<ModuloDoSentry> = () => import('@sentry/deno');
