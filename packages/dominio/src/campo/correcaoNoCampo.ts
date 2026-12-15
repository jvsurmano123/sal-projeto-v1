import { sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { corrigirDistribuicaoNoPacote } from '../sugestoes/correcaoDaDistribuicao.ts';
import { recusar, type AplicacaoNoPacote, type ContextoDoFato } from './apoio.ts';
import type { ErroDoCampo, LancamentoDoCampo, PayloadsDoCampo } from './lancamento.ts';
import type { EventoDoPacote, PacoteDoCampo } from './pacoteDoCampo.ts';

type Distribuicao = PayloadsDoCampo['distribuicao'];

const CAMPO_DA_CORRECAO = 'corrigeLancamentoId';

export function eventoJaNoPacote(pacote: PacoteDoCampo, id: string): boolean {
  return pacote.eventos.some((evento) => evento.id === id || (evento.correcoes ?? []).includes(id));
}

export function ehEventoDeCorrecao(evento: EventoDoPacote): boolean {
  return typeof evento.payload[CAMPO_DA_CORRECAO] === 'string';
}

export function sacosDoEvento(evento: EventoDoPacote): number {
  const sacos = evento.payload['sacos'];
  return typeof sacos === 'number' ? sacos : 0;
}

function textoDoPayload(evento: EventoDoPacote, campo: string): string | undefined {
  const valor = evento.payload[campo];
  return typeof valor === 'string' ? valor : undefined;
}

function ehOutroLancamento(anterior: EventoDoPacote, payload: Distribuicao, dia: string): boolean {
  return (
    anterior.tipo !== 'distribuicao' ||
    anterior.situacao !== 'aceito' ||
    anterior.diaFato !== dia ||
    textoDoPayload(anterior, 'cochoId') !== payload.cochoId ||
    textoDoPayload(anterior, 'suplementoId') !== payload.suplementoId ||
    ehEventoDeCorrecao(anterior)
  );
}

export function anteriorDaCorrecao(
  pacote: PacoteDoCampo,
  payload: Distribuicao,
  dia: string,
): Resultado<EventoDoPacote, ErroDoCampo> {
  const anterior = pacote.eventos.find(({ id }) => id === payload.corrigeLancamentoId);
  if (anterior === undefined || anterior.situacao === 'rejeitado' || anterior.situacao === 'anulado') {
    return recusar('lancamento_anterior_nao_encontrado', CAMPO_DA_CORRECAO);
  }
  if (ehOutroLancamento(anterior, payload, dia)) return recusar('lancamento_anterior_diferente', CAMPO_DA_CORRECAO);
  return sucesso(anterior);
}

export function aplicarCorrecaoDaDistribuicao(
  pacote: PacoteDoCampo,
  payload: Distribuicao,
  contexto: ContextoDoFato,
): AplicacaoNoPacote {
  const anterior = anteriorDaCorrecao(pacote, payload, contexto.dia);
  if (!anterior.ok) return anterior;
  return corrigirDistribuicaoNoPacote(pacote, {
    tipo: 'corrigir',
    original: payload,
    vigentes: sacosDoEvento(anterior.valor),
    sacos: payload.sacos,
  });
}

export function substituirOAnterior(pacote: PacoteDoCampo, lancamento: LancamentoDoCampo): PacoteDoCampo | undefined {
  if (lancamento.tipo !== 'distribuicao') return undefined;
  const { corrigeLancamentoId, ...vigente } = lancamento.payload;
  if (corrigeLancamentoId === undefined || !pacote.eventos.some(({ id }) => id === corrigeLancamentoId)) {
    return undefined;
  }
  const eventos = pacote.eventos.map((evento) =>
    evento.id === corrigeLancamentoId
      ? { ...evento, payload: { ...vigente }, correcoes: [...(evento.correcoes ?? []), lancamento.id] }
      : evento,
  );
  return { ...pacote, eventos };
}
