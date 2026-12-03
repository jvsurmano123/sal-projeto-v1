import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import {
  CONSULTORES_DA_FAZENDA,
  DONOS_DA_FAZENDA,
  estaEmBranco,
  exigirPapel,
  type ContextoDoComando,
  type PapelNoComando,
  type RecusaDoComando,
} from './registro.ts';

export const TIPOS_DO_PEDIDO = ['transferencia', 'compra_venda', 'abate', 'ajuste_estoque', 'entrega'] as const;
export const SITUACOES_DO_PEDIDO = ['pendente', 'aprovado', 'rejeitado'] as const;

export type TipoDoPedido = (typeof TIPOS_DO_PEDIDO)[number];

export type PedidoDeAprovacao = {
  readonly id: string;
  readonly fazendaId: string;
  readonly versao: number;
  readonly tipo: TipoDoPedido;
  readonly titulo: string;
  readonly detalhe: string;
  readonly solicitanteId: string;
  readonly solicitadoEm: string;
  readonly situacao: (typeof SITUACOES_DO_PEDIDO)[number];
  readonly motivo: string | null;
  readonly decididoPor: string | null;
  readonly decididoEm: string | null;
};

export type ComandoDoPedido =
  | {
      readonly tipo: 'pedir';
      readonly pedido: Pick<PedidoDeAprovacao, 'id' | 'fazendaId' | 'tipo' | 'titulo' | 'detalhe'>;
    }
  | { readonly tipo: 'aprovar' }
  | { readonly tipo: 'rejeitar'; readonly motivo: string };

export type RecusaDoPedido = RecusaDoComando | { readonly codigo: 'pedido_da_propria_pessoa' };

type Decisao = Resultado<PedidoDeAprovacao, RecusaDoPedido>;

const QUEM_PEDE: Readonly<Record<TipoDoPedido, ReadonlyArray<PapelNoComando>>> = {
  transferencia: ['gerente', 'capataz', 'vaqueiro'],
  compra_venda: ['gerente', 'capataz'],
  abate: ['gerente', 'capataz'],
  ajuste_estoque: ['gerente'],
  entrega: CONSULTORES_DA_FAZENDA,
};

const QUEM_DECIDE: Readonly<Record<TipoDoPedido, ReadonlyArray<PapelNoComando>>> = {
  transferencia: [...DONOS_DA_FAZENDA, 'gerente'],
  compra_venda: DONOS_DA_FAZENDA,
  abate: DONOS_DA_FAZENDA,
  ajuste_estoque: [...DONOS_DA_FAZENDA, 'gerente'],
  entrega: ['gestor_regiao', 'diretoria'],
};

export function podeDecidirPedido(tipo: TipoDoPedido, papel: PapelNoComando): boolean {
  return QUEM_DECIDE[tipo].includes(papel);
}

function pedir({ pedido }: Extract<ComandoDoPedido, { tipo: 'pedir' }>, { autor, agora }: ContextoDoComando): Decisao {
  const permitido = exigirPapel(autor, pedido.fazendaId, QUEM_PEDE[pedido.tipo]);
  if (!permitido.ok) return permitido;
  return sucesso({
    ...pedido,
    versao: 1,
    solicitanteId: autor.id,
    solicitadoEm: agora,
    situacao: 'pendente',
    motivo: null,
    decididoPor: null,
    decididoEm: null,
  });
}

function recusaParaDecidir(atual: PedidoDeAprovacao, { autor }: ContextoDoComando): RecusaDoPedido | null {
  const permitido = exigirPapel(autor, atual.fazendaId, QUEM_DECIDE[atual.tipo]);
  if (!permitido.ok) return permitido.erro;
  if (atual.solicitanteId === autor.id) return { codigo: 'pedido_da_propria_pessoa' };
  return atual.situacao === 'pendente' ? null : { codigo: 'situacao_nao_permite' };
}

export function decidirPedido(
  atual: PedidoDeAprovacao | null,
  comando: ComandoDoPedido,
  contexto: ContextoDoComando,
): Decisao {
  if (comando.tipo === 'pedir') return pedir(comando, contexto);
  if (atual === null) return falha({ codigo: 'registro_nao_encontrado' });
  const recusa = recusaParaDecidir(atual, contexto);
  if (recusa !== null) return falha(recusa);
  if (comando.tipo === 'rejeitar' && estaEmBranco(comando.motivo)) return falha({ codigo: 'motivo_obrigatorio' });
  return sucesso({
    ...atual,
    versao: atual.versao + 1,
    situacao: comando.tipo === 'aprovar' ? 'aprovado' : 'rejeitado',
    motivo: comando.tipo === 'rejeitar' ? comando.motivo.trim() : null,
    decididoPor: contexto.autor.id,
    decididoEm: contexto.agora,
  });
}
