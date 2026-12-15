import type { LinkDaEntregaAberto, LinkIndisponivel } from '@central/aplicacao';
import type { Resultado } from '@central/dominio';
import { criarRegistrador } from '../_compartilhado/log.ts';
import type { DependenciasDaFuncaoPublica } from '../_compartilhado/manipuladorPublico.ts';

const NOME_DA_FUNCAO = 'abrir-entrega';
const STATUS_DO_REDIRECIONAMENTO = 302;
const STATUS_DO_LINK_INDISPONIVEL = 404;
const STATUS_DO_METODO_NAO_PERMITIDO = 405;
const STATUS_SEM_CONTEUDO = 204;
const METODOS_PERMITIDOS = 'GET, OPTIONS';
const PRIMEIRO_STATUS_DE_DEFEITO = 500;
const CABECALHOS_SEM_CACHE = { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } as const;

export const CORPO_DO_LINK_INDISPONIVEL = JSON.stringify({ ok: false, erros: [{ codigo: 'link_indisponivel' }] });

export type AbrirLinkDaEntrega = (token: string) => Promise<Resultado<LinkDaEntregaAberto, LinkIndisponivel>>;

function responderJson(corpo: string, status: number): Response {
  return new Response(corpo, {
    status,
    headers: { ...CABECALHOS_SEM_CACHE, 'content-type': 'application/json; charset=utf-8' },
  });
}

function erroComCodigo(codigo: string): string {
  return JSON.stringify({ ok: false, erros: [{ codigo }] });
}

async function atender(abrir: AbrirLinkDaEntrega, requisicao: Request): Promise<Response> {
  if (requisicao.method === 'OPTIONS') {
    return new Response(null, {
      status: STATUS_SEM_CONTEUDO,
      headers: { ...CABECALHOS_SEM_CACHE, allow: METODOS_PERMITIDOS },
    });
  }
  if (requisicao.method !== 'GET') {
    return responderJson(erroComCodigo('metodo_nao_permitido'), STATUS_DO_METODO_NAO_PERMITIDO);
  }
  const token = new URL(requisicao.url).searchParams.get('token') ?? '';
  const aberto = await abrir(token);
  if (!aberto.ok) return responderJson(CORPO_DO_LINK_INDISPONIVEL, STATUS_DO_LINK_INDISPONIVEL);
  return new Response(null, {
    status: STATUS_DO_REDIRECIONAMENTO,
    headers: { ...CABECALHOS_SEM_CACHE, location: aberto.valor.url },
  });
}

export function criarManipuladorDoLink(abrir: AbrirLinkDaEntrega, dependencias: DependenciasDaFuncaoPublica) {
  return async (requisicao: Request): Promise<Response> => {
    const inicio = dependencias.agoraEmMs();
    const requisicaoId = dependencias.novoIdDeRequisicao();
    const log = criarRegistrador(dependencias.escreverLog, {
      funcao: NOME_DA_FUNCAO,
      requisicaoId,
      origem: null,
      versaoApp: null,
      aparelhoId: null,
    });
    const resposta = await atender(abrir, requisicao).catch(async (erro: unknown) => {
      await dependencias.rastrearErro.capturar(erro, { funcao: NOME_DA_FUNCAO, requisicaoId }).catch(() => undefined);
      return responderJson(erroComCodigo('defeito_interno'), PRIMEIRO_STATUS_DE_DEFEITO);
    });
    const extras = { duracaoMs: Math.round(dependencias.agoraEmMs() - inicio), status: resposta.status };
    if (resposta.status >= PRIMEIRO_STATUS_DE_DEFEITO) log.relatarErro('requisição com defeito', extras);
    else log.informar('requisição atendida', extras);
    resposta.headers.set('x-requisicao-id', requisicaoId);
    return resposta;
  };
}
