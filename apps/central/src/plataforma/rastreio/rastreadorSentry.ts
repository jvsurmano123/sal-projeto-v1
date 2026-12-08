import type { ContextoDoErro, RastreadorDeErros } from '@central/aplicacao';
import type { ErrorEvent, Event, User } from '@sentry/react';

export type ModuloDoSentry = typeof import('@sentry/react');

type RequisicaoDoSentry = NonNullable<Event['request']>;

export type OpcoesDoSentry = {
  readonly dsn: string;
  readonly ambiente: 'homologacao' | 'producao';
  readonly versao: string;
  readonly carregarSdk: () => Promise<ModuloDoSentry>;
  readonly lerUsuarioId?: () => string | undefined;
};

export function criarRastreadorSentry(opcoes: OpcoesDoSentry): RastreadorDeErros {
  const sdk = opcoes.carregarSdk().then((Sentry) => {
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
      sdk.then((Sentry) => Sentry.captureException(erro, opcoesDaCaptura(opcoes, contexto))).catch(() => undefined),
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

function opcoesDaCaptura(opcoes: OpcoesDoSentry, contexto: ContextoDoErro | undefined) {
  const usuarioId = contexto?.usuarioId ?? opcoes.lerUsuarioId?.();
  return {
    tags: etiquetas(contexto),
    ...(usuarioId === undefined ? {} : { user: { id: usuarioId } }),
  };
}

function etiquetas(contexto: ContextoDoErro | undefined): Readonly<Record<string, string>> {
  return {
    ...(contexto?.tela === undefined ? {} : { prancheta: contexto.tela }),
    ...(contexto?.fazendaId === undefined ? {} : { fazenda_id: contexto.fazendaId }),
  };
}
