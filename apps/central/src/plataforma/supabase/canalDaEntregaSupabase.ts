import type { CanalDaEntrega, FalhaDaEntrega, PedidoComComentario } from '@central/aplicacao';
import {
  esquemaDeRespostaDaFuncao,
  esquemaDoDocumentoEntregue,
  type DocumentoEntregueNaResposta,
  type EntregarDocumento,
} from '@central/contratos';
import { falha, paraInstante, sucesso, type Resultado } from '@central/dominio';
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import type { ClienteSupabase } from './clienteSupabase.ts';

const FUNCAO = 'entregar-documento';
const BUCKET = 'entrega';
const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoDocumentoEntregue);
const SEM_PERMISSAO = new Set(['sem_vinculo_com_a_fazenda', 'acao_fora_do_perfil', 'nao_autenticado']);

type Chamada = { readonly pedido: PedidoComComentario; readonly entregaId: string | null };

function corpoDoPedido({ pedido, entregaId }: Chamada): EntregarDocumento {
  const modo: EntregarDocumento['modo'] = entregaId === null ? 'previa' : 'entrega';
  const base = { fazendaId: pedido.fazendaId, versao: pedido.versao, modo, comentario: pedido.comentario, entregaId };
  switch (pedido.tipo) {
    case 'carga_suporte':
      return { ...base, tipo: pedido.tipo };
    case 'planejamento_alimentar':
      return { ...base, tipo: pedido.tipo, ano: pedido.ano };
    case 'pan':
      return { ...base, tipo: pedido.tipo, ano: pedido.ano };
  }
}

function falhaDoCodigo(codigo: string | undefined): FalhaDaEntrega {
  if (codigo === undefined) return { codigo: 'falha_no_servidor' };
  if (SEM_PERMISSAO.has(codigo)) return { codigo: 'sem_permissao' };
  if (codigo === 'versao_nao_publicada' || codigo === 'versao_inexistente') return { codigo };
  return { codigo: 'falha_no_servidor' };
}

async function falhaDaChamada(erro: unknown): Promise<FalhaDaEntrega> {
  if (erro instanceof FunctionsFetchError) return { codigo: 'sem_conexao' };
  if (!(erro instanceof FunctionsHttpError) || !(erro.context instanceof Response)) {
    return { codigo: 'falha_no_servidor' };
  }
  const lida = esquemaDaResposta.safeParse(await erro.context.json().catch(() => undefined));
  return falhaDoCodigo(lida.success && !lida.data.ok ? lida.data.erros[0]?.codigo : undefined);
}

async function chamarFuncao(
  cliente: ClienteSupabase,
  corpo: EntregarDocumento,
): Promise<Resultado<DocumentoEntregueNaResposta, FalhaDaEntrega>> {
  const chamada = await cliente.functions.invoke<unknown>(FUNCAO, { body: corpo });
  const resposta: unknown = chamada.data;
  if (chamada.error !== null) return falha(await falhaDaChamada(chamada.error));
  const lida = esquemaDaResposta.safeParse(resposta);
  if (!lida.success || !lida.data.ok) return falha({ codigo: 'falha_no_servidor' });
  return sucesso(lida.data.dados);
}

function bytesDoBase64(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (caractere) => caractere.charCodeAt(0));
}

export function criarCanalDaEntregaSupabase(cliente: ClienteSupabase): Omit<CanalDaEntrega, 'resumir'> {
  return {
    verPrevia: async (pedido) => {
      const resposta = await chamarFuncao(cliente, corpoDoPedido({ pedido, entregaId: null }));
      if (!resposta.ok) return resposta;
      if (resposta.valor.modo !== 'previa') return falha({ codigo: 'falha_no_servidor' });
      return sucesso(bytesDoBase64(resposta.valor.pdfEmBase64));
    },
    entregar: async (pedido) => {
      const resposta = await chamarFuncao(cliente, corpoDoPedido({ pedido, entregaId: pedido.entregaId }));
      if (!resposta.ok) return resposta;
      if (resposta.valor.modo !== 'entrega') return falha({ codigo: 'falha_no_servidor' });
      const { entregaId, caminho, entregueEm } = resposta.valor;
      return sucesso({ entregaId, caminho, entregueEm: paraInstante(Date.parse(entregueEm)) });
    },
    baixar: async (caminho) => {
      const { data: arquivo, error: erro } = await cliente.storage.from(BUCKET).download(caminho);
      if (erro !== null) return falha({ codigo: 'falha_no_servidor' });
      return sucesso(new Uint8Array(await arquivo.arrayBuffer()));
    },
  };
}
