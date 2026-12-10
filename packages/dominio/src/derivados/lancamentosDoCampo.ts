import type { Instante } from '../compartilhado/datas.ts';

export const ORIGEM_DO_LANCAMENTO_DO_CAMPO = 'app_campo';

export const TIPOS_DE_VISITA_DA_MAXIMA = [
  'visita_aberta',
  'roteiro_item',
  'observacao',
  'odometro_inicial',
  'odometro_final',
  'visita_encerrada',
] as const;

export const SITUACOES_QUE_CONTAM_COMO_LANCAMENTO_DO_CAMPO = ['aceito', 'aguardando_aprovacao', 'em_revisao'] as const;

export type EventoDoCampoParaUltimoLancamento = {
  readonly origem: string;
  readonly tipo: string;
  readonly situacao: string;
  readonly autorTemVinculoComAFazenda: boolean;
  readonly autorEhDaEquipeMaxima: boolean;
  readonly registradoEm: Instante;
};

export type UltimoLancamentoDoCampo = {
  readonly em: Instante | null;
  readonly temEventos: boolean;
};

export function contaComoLancamentoDoCampo(lancamento: EventoDoCampoParaUltimoLancamento): boolean {
  const ehVisita = TIPOS_DE_VISITA_DA_MAXIMA.some((tipo) => tipo === lancamento.tipo);
  const situacaoConta = SITUACOES_QUE_CONTAM_COMO_LANCAMENTO_DO_CAMPO.some(
    (situacao) => situacao === lancamento.situacao,
  );
  return (
    lancamento.origem === ORIGEM_DO_LANCAMENTO_DO_CAMPO &&
    !ehVisita &&
    situacaoConta &&
    lancamento.autorTemVinculoComAFazenda &&
    !lancamento.autorEhDaEquipeMaxima
  );
}

export function ultimoLancamentoDoCampo(
  lancamentos: ReadonlyArray<EventoDoCampoParaUltimoLancamento>,
): Instante | null {
  let ultimo: Instante | null = null;
  for (const lancamento of lancamentos) {
    if (!contaComoLancamentoDoCampo(lancamento)) continue;
    if (ultimo === null || lancamento.registradoEm > ultimo) ultimo = lancamento.registradoEm;
  }
  return ultimo;
}
