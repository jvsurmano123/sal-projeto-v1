import type { PedidoDeAprovacao, TipoDoPedido } from '@central/dominio';
import { diaCurto } from './fazendaDoDono/formatos.ts';
import { resumoDoLancamento } from './fazendaDoDono/lancamentosDoCampo.ts';

export type EventoAguardandoAprovacao = {
  readonly id: string;
  readonly tipo: string;
  readonly dia_fato: string;
  readonly registrado_em: string;
  readonly autor_id: string;
  readonly payload: unknown;
};

const TIPO_DO_PEDIDO: Readonly<Record<string, TipoDoPedido>> = {
  compra: 'compra_venda',
  venda: 'compra_venda',
  abate: 'abate',
  transferencia: 'transferencia',
  estoque_ajuste: 'ajuste_estoque',
};

export function pedidoDoEvento(evento: EventoAguardandoAprovacao, fazendaId: string): PedidoDeAprovacao | undefined {
  const tipo = TIPO_DO_PEDIDO[evento.tipo];
  if (tipo === undefined) return undefined;
  return {
    id: evento.id,
    fazendaId,
    versao: 1,
    tipo,
    titulo: resumoDoLancamento(evento.tipo, evento.payload),
    detalhe: `Dia da fazenda ${diaCurto(evento.dia_fato)}`,
    solicitanteId: evento.autor_id,
    solicitadoEm: evento.registrado_em,
    situacao: 'pendente',
    motivo: null,
    decididoPor: null,
    decididoEm: null,
  };
}
