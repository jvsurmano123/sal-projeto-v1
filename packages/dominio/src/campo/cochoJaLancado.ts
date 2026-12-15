import { autorizar, type UsuarioParaAutorizar } from '../autorizacao/autorizar.ts';
import { eventosValidos } from './consultasDaRotina.ts';
import { ehEventoDeCorrecao, sacosDoEvento } from './correcaoNoCampo.ts';
import type { EventoDoPacote, PacoteDoCampo, SituacaoDoEvento } from './pacoteDoCampo.ts';
import { quemLancou, type QuemLancou } from './pessoaDoCampo.ts';

export type DistribuicaoNoCocho = {
  readonly id: string;
  readonly sacos: number;
  readonly registradoEm: string;
  readonly autorId: string;
  readonly situacao: SituacaoDoEvento;
  readonly suplementoId: string | null;
};

export type MotivoParaNaoCorrigir = 'evento_de_outra_pessoa' | 'sem_permissao' | 'em_revisao' | 'outro_suplemento';

export type CochoJaLancado = {
  readonly lancamentos: number;
  readonly totalDeSacos: number;
  readonly ultimo: DistribuicaoNoCocho;
  readonly quem: QuemLancou;
  readonly naoPodeCorrigir: MotivoParaNaoCorrigir | null;
};

export type PedidoDoCocho = {
  readonly cochoId: string;
  readonly suplementoId: string;
  readonly dia: string;
  readonly usuario: UsuarioParaAutorizar;
};

function daDistribuicao(evento: EventoDoPacote): DistribuicaoNoCocho {
  const suplementoId = evento.payload['suplementoId'];
  return {
    id: evento.id,
    sacos: sacosDoEvento(evento),
    registradoEm: evento.registradoEm,
    autorId: evento.autorId,
    situacao: evento.situacao,
    suplementoId: typeof suplementoId === 'string' ? suplementoId : null,
  };
}

export function distribuicoesDoCochoNoDia(
  foto: PacoteDoCampo,
  cochoId: string,
  dia: string,
): ReadonlyArray<DistribuicaoNoCocho> {
  return eventosValidos(foto, 'distribuicao')
    .filter((evento) => evento.diaFato === dia && evento.payload['cochoId'] === cochoId && !ehEventoDeCorrecao(evento))
    .map(daDistribuicao)
    .sort((um, outro) => um.registradoEm.localeCompare(outro.registradoEm));
}

function motivoParaNaoCorrigir(
  foto: PacoteDoCampo,
  ultimo: DistribuicaoNoCocho,
  pedido: PedidoDoCocho,
): MotivoParaNaoCorrigir | null {
  if (ultimo.situacao !== 'aceito') return 'em_revisao';
  if (ultimo.suplementoId !== pedido.suplementoId) return 'outro_suplemento';
  const acao = { tipo: 'corrigir_evento', autorId: ultimo.autorId, mes: 'aberto' } as const;
  const autorizado = autorizar(pedido.usuario, acao, { id: foto.fazendaId });
  if (autorizado.ok) return null;
  return autorizado.erro.codigo === 'evento_de_outra_pessoa' ? 'evento_de_outra_pessoa' : 'sem_permissao';
}

export function cochoJaLancadoNoDia(foto: PacoteDoCampo, pedido: PedidoDoCocho): CochoJaLancado | null {
  const doDia = distribuicoesDoCochoNoDia(foto, pedido.cochoId, pedido.dia);
  const ultimo = doDia.at(-1);
  if (ultimo === undefined) return null;
  return {
    lancamentos: doDia.length,
    totalDeSacos: doDia.reduce((soma, { sacos }) => soma + sacos, 0),
    ultimo,
    quem: quemLancou(foto.pessoas, ultimo.autorId, pedido.usuario.id),
    naoPodeCorrigir: motivoParaNaoCorrigir(foto, ultimo, pedido),
  };
}
