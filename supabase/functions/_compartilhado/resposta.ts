import type { ErroDaFuncao, RespostaDaFuncao } from '@central/contratos';

export type TipoDeFalha =
  | 'entrada_invalida'
  | 'nao_autenticado'
  | 'sem_permissao'
  | 'metodo_nao_permitido'
  | 'conflito_de_versao'
  | 'regra'
  | 'defeito';

export type ErrosDaFuncao = readonly [ErroDaFuncao, ...ErroDaFuncao[]];

export type FalhaNaFuncao = { readonly tipo: TipoDeFalha; readonly erros: ErrosDaFuncao };

const STATUS_DA_FALHA: Readonly<Record<TipoDeFalha, number>> = {
  entrada_invalida: 400,
  nao_autenticado: 401,
  sem_permissao: 403,
  metodo_nao_permitido: 405,
  conflito_de_versao: 409,
  regra: 422,
  defeito: 500,
};

const STATUS_DE_SUCESSO = 200;
const STATUS_SEM_CONTEUDO = 204;

export const CABECALHOS_DE_CORS: Readonly<Record<string, string>> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers':
    'authorization, apikey, content-type, x-client-info, x-central-origem, x-central-versao-app, x-central-aparelho-id',
};

export function falhaNaFuncao(tipo: TipoDeFalha, erro: ErroDaFuncao, ...demais: ErroDaFuncao[]): FalhaNaFuncao {
  return { tipo, erros: [erro, ...demais] };
}

export function statusDaFalha(tipo: TipoDeFalha): number {
  return STATUS_DA_FALHA[tipo];
}

export function responderSucesso(dados: unknown): Response {
  return responderJson({ ok: true, dados }, STATUS_DE_SUCESSO);
}

export function responderFalha(falha: FalhaNaFuncao): Response {
  return responderJson({ ok: false, erros: [...falha.erros] }, statusDaFalha(falha.tipo));
}

export function responderPreflight(): Response {
  return new Response(null, { status: STATUS_SEM_CONTEUDO, headers: CABECALHOS_DE_CORS });
}

function responderJson(corpo: RespostaDaFuncao<unknown>, status: number): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...CABECALHOS_DE_CORS, 'content-type': 'application/json; charset=utf-8' },
  });
}
