import type { ContextoDoErro, RastreadorDeErros } from '@central/aplicacao';
import type { Event, ErrorEvent, User } from '@sentry/deno';

export type ModuloDoSentry = typeof import('@sentry/deno');

type RequisicaoDoSentry = NonNullable<Event['request']>;

export type OpcoesDoRastreioDoSentry = {
  readonly dsn?: string;
  readonly ambiente: 'homologacao' | 'producao';
  readonly versao: string;
  readonly carregarSdk?: () => Promise<ModuloDoSentry>;
};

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
    });
    return Sentry;
  });
  return {
    capturar: (erro, contexto) =>
      sdk.then((Sentry) => Sentry.captureException(erro, opcoesDaCaptura(contexto))).catch(() => undefined),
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
  return limpo;
}

function somenteId(usuario: User | undefined): User | undefined {
  if (usuario?.id === undefined) return undefined;
  return { id: usuario.id };
}

function semCorpoDaRequisicao(requisicao: RequisicaoDoSentry | undefined): RequisicaoDoSentry | undefined {
  if (requisicao === undefined) return undefined;
  return {
    ...(requisicao.url === undefined ? {} : { url: requisicao.url }),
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
