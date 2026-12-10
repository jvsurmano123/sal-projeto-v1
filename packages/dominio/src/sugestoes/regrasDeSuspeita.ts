import type { LancamentoDoCampo, PayloadsDoCampo } from '../campo/lancamento.ts';
import type { EventoDoPacote, PacoteDoCampo } from '../campo/pacoteDoCampo.ts';

export const VEZES_ACIMA_DA_INSTRUCAO_DE_COCHO = 3;
export const VEZES_ACIMA_DA_MEDIANA_DO_COCHO = 3;
export const MINIMO_DE_DISTRIBUICOES_NO_HISTORICO = 3;
export const DISTRIBUICOES_LIDAS_NO_HISTORICO = 10;
const METADE = 2;

export type RegraDeSuspeita = 'fora_da_faixa' | 'salto_no_historico';

export type SuspeitaDaDistribuicao = {
  readonly regra: RegraDeSuspeita;
  readonly sacos: number;
  readonly referencia: number;
  readonly limite: number;
};

type Distribuicao = PayloadsDoCampo['distribuicao'];

function foraDaFaixa(payload: Distribuicao): SuspeitaDaDistribuicao | undefined {
  const instrucao = payload.instrucaoSacos;
  if (instrucao === null || instrucao <= 0) return undefined;
  const limite = instrucao * VEZES_ACIMA_DA_INSTRUCAO_DE_COCHO;
  if (payload.sacos <= limite) return undefined;
  return { regra: 'fora_da_faixa', sacos: payload.sacos, referencia: instrucao, limite };
}

function sacosDoEvento(evento: EventoDoPacote): number | undefined {
  const sacos = evento.payload['sacos'];
  return typeof sacos === 'number' && Number.isFinite(sacos) ? sacos : undefined;
}

function mesmoCochoELote(evento: EventoDoPacote, payload: Distribuicao): boolean {
  return evento.payload['cochoId'] === payload.cochoId && evento.payload['loteId'] === payload.loteId;
}

export function medianaDosSacos(sacos: ReadonlyArray<number>): number {
  const ordenados = [...sacos].sort((um, outro) => um - outro);
  const meio = Math.floor(ordenados.length / METADE);
  if (ordenados.length % METADE === 1) return ordenados[meio] ?? 0;
  return ((ordenados[meio - 1] ?? 0) + (ordenados[meio] ?? 0)) / METADE;
}

export function historicoDoCocho(pacote: PacoteDoCampo, lancamento: LancamentoDoCampo): ReadonlyArray<number> {
  if (lancamento.tipo !== 'distribuicao') return [];
  const payload = lancamento.payload;
  return pacote.eventos
    .filter(
      (evento) =>
        evento.tipo === 'distribuicao' &&
        evento.situacao === 'aceito' &&
        evento.id !== lancamento.id &&
        evento.registradoEm <= lancamento.registradoEm &&
        mesmoCochoELote(evento, payload),
    )
    .sort((um, outro) => outro.registradoEm.localeCompare(um.registradoEm))
    .slice(0, DISTRIBUICOES_LIDAS_NO_HISTORICO)
    .flatMap((evento) => {
      const sacos = sacosDoEvento(evento);
      return sacos === undefined ? [] : [sacos];
    });
}

function saltoNoHistorico(pacote: PacoteDoCampo, lancamento: LancamentoDoCampo): SuspeitaDaDistribuicao | undefined {
  if (lancamento.tipo !== 'distribuicao') return undefined;
  const historico = historicoDoCocho(pacote, lancamento);
  if (historico.length < MINIMO_DE_DISTRIBUICOES_NO_HISTORICO) return undefined;
  const mediana = medianaDosSacos(historico);
  if (mediana <= 0) return undefined;
  const limite = mediana * VEZES_ACIMA_DA_MEDIANA_DO_COCHO;
  if (lancamento.payload.sacos <= limite) return undefined;
  return { regra: 'salto_no_historico', sacos: lancamento.payload.sacos, referencia: mediana, limite };
}

export function suspeitasDaDistribuicao(
  pacote: PacoteDoCampo,
  lancamento: LancamentoDoCampo,
): ReadonlyArray<SuspeitaDaDistribuicao> {
  if (lancamento.tipo !== 'distribuicao') return [];
  return [foraDaFaixa(lancamento.payload), saltoNoHistorico(pacote, lancamento)].filter(
    (suspeita): suspeita is SuspeitaDaDistribuicao => suspeita !== undefined,
  );
}
