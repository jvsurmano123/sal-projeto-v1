/**
 * Lançamentos mensais por retiro (confinamento e reposição) — regras de gravação.
 *
 *  - O registro é identificado pelo `id`. Editar atualiza o MESMO id; nunca
 *    grava "por período" (farm, retiro, ano, mês), o que sobrescrevia em
 *    silêncio o lançamento de outro período ao trocar o mês na edição.
 *  - O banco tem UNIQUE (farm_id, retiro_id, year, month). Se o período de
 *    destino já tem OUTRO lançamento, o usuário é avisado (PeriodoOcupadoError).
 */

export type EntidadeMensal = 'confinement' | 'replacement';

interface ChavePeriodo {
  id?: string | null;
  retiro_id?: string | null;
  year?: number | null;
  month?: number | null;
}

const ROTULO: Record<EntidadeMensal, string> = {
  confinement: 'confinamento',
  replacement: 'reposição',
};

export class PeriodoOcupadoError extends Error {
  readonly code = 'PERIODO_OCUPADO';
  constructor(entidade: EntidadeMensal, month: number, year: number) {
    super(
      `Já existe um lançamento de ${ROTULO[entidade]} para este retiro em ` +
      `${String(month).padStart(2, '0')}/${year}. Edite o lançamento existente ` +
      'ou escolha outro mês.',
    );
    this.name = 'PeriodoOcupadoError';
  }
}

/**
 * Procura, entre os registros já carregados, OUTRO lançamento (id diferente)
 * no mesmo retiro/mês/ano. Só um aviso antecipado; a palavra final é do banco.
 */
export function outroNoMesmoPeriodo<T extends ChavePeriodo>(registro: ChavePeriodo, conhecidos: readonly T[]): T | undefined {
  return conhecidos.find((r) =>
    r.id !== registro.id &&
    r.retiro_id === registro.retiro_id &&
    Number(r.year) === Number(registro.year) &&
    Number(r.month) === Number(registro.month),
  );
}

/** Erro do Postgres de chave única (23505). */
export function ehViolacaoDeUnicidade(error: { code?: string; message?: string } | null | undefined): boolean {
  return error?.code === '23505' || /duplicate key|unique constraint/i.test(error?.message ?? '');
}
