import type { AcaoNaFazenda, ExcecoesDoUsuario, RecusaNaFazenda } from '../autorizacao/autorizar.ts';
import { autorizar } from '../autorizacao/autorizar.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import {
  CONSULTORES_DA_FAZENDA,
  DONOS_DA_FAZENDA,
  estaEmBranco,
  exigirPapel,
  papeisNaFazenda,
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

export type RecusaDoPedido =
  | RecusaDoComando
  | { readonly codigo: 'pedido_da_propria_pessoa' }
  | { readonly codigo: 'acao_desligada_para_o_usuario' };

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

const ACAO_PARA_PEDIR: Readonly<Record<Exclude<TipoDoPedido, 'entrega'>, AcaoNaFazenda>> = {
  transferencia: { tipo: 'transferir_entre_pastos' },
  compra_venda: { tipo: 'comprar_vender_ou_abater' },
  abate: { tipo: 'comprar_vender_ou_abater' },
  ajuste_estoque: { tipo: 'ajustar_estoque' },
};

export function podeDecidirPedido(tipo: TipoDoPedido, papel: PapelNoComando, excecoes?: ExcecoesDoUsuario): boolean {
  if (tipo !== 'entrega') {
    if (excecoes?.aprovar === 'desliga') return false;
    if (excecoes?.aprovar === 'liga') return true;
  }
  return QUEM_DECIDE[tipo].includes(papel);
}

function recusaDaAutorizacao(recusa: RecusaNaFazenda): RecusaDoPedido {
  if (recusa.codigo === 'acao_desligada_para_o_usuario') return { codigo: 'acao_desligada_para_o_usuario' };
  if (recusa.codigo === 'sem_vinculo_com_a_fazenda') return { codigo: 'sem_vinculo_com_a_fazenda' };
  return { codigo: 'acao_fora_do_perfil' };
}

function temAprovarLigado(autor: ContextoDoComando['autor'], fazendaId: string): boolean {
  return autor.vinculos.some(
    (vinculo) =>
      vinculo.fazendaId === fazendaId && vinculo.papel === 'usuario_fazenda' && vinculo.excecoes?.aprovar === 'liga',
  );
}

function pedir({ pedido }: Extract<ComandoDoPedido, { tipo: 'pedir' }>, { autor, agora }: ContextoDoComando): Decisao {
  if (pedido.tipo === 'entrega') {
    const permitido = exigirPapel(autor, pedido.fazendaId, QUEM_PEDE.entrega);
    if (!permitido.ok) return permitido;
  } else {
    const permitido = autorizar(autor, ACAO_PARA_PEDIR[pedido.tipo], { id: pedido.fazendaId });
    if (!permitido.ok) return falha(recusaDaAutorizacao(permitido.erro));
  }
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

export function recusaParaDecidirPedido(
  atual: PedidoDeAprovacao,
  autor: ContextoDoComando['autor'],
): RecusaDoPedido | null {
  if (atual.tipo === 'entrega') {
    const permitido = exigirPapel(autor, atual.fazendaId, QUEM_DECIDE.entrega);
    if (!permitido.ok) return permitido.erro;
  } else {
    const permitido = autorizar(autor, { tipo: 'aprovar' }, { id: atual.fazendaId });
    if (!permitido.ok) return recusaDaAutorizacao(permitido.erro);
    const papeis = papeisNaFazenda(autor, atual.fazendaId);
    if (!temAprovarLigado(autor, atual.fazendaId) && !papeis.some((papel) => QUEM_DECIDE[atual.tipo].includes(papel))) {
      return { codigo: 'acao_fora_do_perfil' };
    }
  }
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
  const recusa = recusaParaDecidirPedido(atual, contexto.autor);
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
