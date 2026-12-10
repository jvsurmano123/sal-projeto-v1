import { falha, sucesso, type Resultado } from '@central/dominio';
import type { FalhaDoLink, LinkGerado, LinkRenovado, LinksDaEntrega } from '../../funcionalidades/entrega/portas.ts';
import type { ClienteSupabase } from './clienteSupabase.ts';

const PERMISSAO_NEGADA = '42501';
const STATUS_SEM_RESPOSTA = 0;
const FUNCAO_PUBLICA = 'functions/v1/abrir-entrega';

type ErroDaRpc = { readonly code?: string };

export function falhaDaRpc(erro: ErroDaRpc, status: number): FalhaDoLink {
  if (status === STATUS_SEM_RESPOSTA) return { codigo: 'sem_conexao' };
  return erro.code === PERMISSAO_NEGADA ? { codigo: 'sem_permissao' } : { codigo: 'falha_no_servidor' };
}

function campoDeTexto(valor: unknown, chave: string): string | undefined {
  if (typeof valor !== 'object' || valor === null) return undefined;
  const campo: unknown = Reflect.get(valor, chave);
  return typeof campo === 'string' && campo.length > 0 ? campo : undefined;
}

export function enderecoDoLink(urlDoSupabase: string, token: string): string {
  return `${urlDoSupabase.replace(/\/+$/, '')}/${FUNCAO_PUBLICA}?token=${encodeURIComponent(token)}`;
}

export function linkGeradoDa(resposta: unknown, urlDoSupabase: string): LinkGerado | undefined {
  const linkId = campoDeTexto(resposta, 'linkId');
  const token = campoDeTexto(resposta, 'token');
  const venceEm = campoDeTexto(resposta, 'venceEm');
  if (linkId === undefined || token === undefined || venceEm === undefined) return undefined;
  return { linkId, endereco: enderecoDoLink(urlDoSupabase, token), venceEm };
}

export function linkRenovadoDa(resposta: unknown): LinkRenovado | undefined {
  const linkId = campoDeTexto(resposta, 'linkId');
  const venceEm = campoDeTexto(resposta, 'venceEm');
  return linkId === undefined || venceEm === undefined ? undefined : { linkId, venceEm };
}

export async function gerarLinkDaEntrega(
  cliente: ClienteSupabase,
  urlDoSupabase: string,
  entregaId: string,
): Promise<Resultado<LinkGerado, FalhaDoLink>> {
  const resposta = await cliente.rpc('gerar_link_da_entrega', { p_entrega_id: entregaId });
  if (resposta.error !== null) return falha(falhaDaRpc(resposta.error, resposta.status));
  const link = linkGeradoDa(resposta.data, urlDoSupabase);
  return link === undefined ? falha({ codigo: 'falha_no_servidor' }) : sucesso(link);
}

export function criarLinksDaEntregaSupabase(cliente: ClienteSupabase, urlDoSupabase: string): LinksDaEntrega {
  return {
    gerar: (entregaId) => gerarLinkDaEntrega(cliente, urlDoSupabase, entregaId),
    renovar: async (linkId) => {
      const resposta = await cliente.rpc('renovar_link_da_entrega', { p_link_id: linkId });
      if (resposta.error !== null) return falha(falhaDaRpc(resposta.error, resposta.status));
      const renovado = linkRenovadoDa(resposta.data);
      return renovado === undefined ? falha({ codigo: 'falha_no_servidor' }) : sucesso(renovado);
    },
    revogar: async (linkId) => {
      const resposta = await cliente.rpc('revogar_link_da_entrega', { p_link_id: linkId });
      if (resposta.error !== null) return falha(falhaDaRpc(resposta.error, resposta.status));
      return sucesso('revogado' as const);
    },
  };
}
