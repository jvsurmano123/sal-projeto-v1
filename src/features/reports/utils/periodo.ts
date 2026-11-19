import { diaLocalDe, lerDiaLocal } from '@/features/herd/utils/dataLocal';
import { diaSeguinte } from '@/lib/gestaoLocal';

/**
 * Período dos relatórios (Histórico, PDF de auditoria e Excel).
 *
 * REGRA: `delivery_date` é um instante (`timestamptz`, gravado em UTC), mas o
 * período que o usuário escolhe são DIAS DA FAZENDA, no fuso do aparelho
 * (America/Sao_Paulo, UTC-3). Uma entrega às 22h do dia 30 é gravada como
 * 01/12 01:00 UTC e continua sendo do dia 30. Comparar pelo dia UTC (`slice(0, 10)`
 * ou `new Date('AAAA-MM-DD')`, que é meia-noite UTC) erra 3 horas nas duas pontas.
 *
 * Toda a tela, os totais, o PDF e o Excel usam as funções deste arquivo.
 */

/** Soma `n` dias a um dia `AAAA-MM-DD` (calendário, sem depender de fuso). */
function somarDias(dia: string, n: number): string {
  const [a, m, d] = dia.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}

/**
 * Instantes (ISO UTC) que delimitam o período em dias locais, para a consulta
 * ao servidor: `de` = 00:00 local do primeiro dia (inclusivo) e `ate` = 00:00
 * local do dia seguinte ao último (exclusivo).
 */
export function limitesDoPeriodoLocal(inicio: string, fim: string): { de: string; ate: string } {
  const de = lerDiaLocal(inicio);
  const ate = lerDiaLocal(diaSeguinte(fim));
  if (!de || !ate) throw new Error(`Período inválido: ${inicio} a ${fim}`);
  return { de: de.toISOString(), ate: ate.toISOString() };
}

/** A entrega caiu (no dia local) entre `inicio` e `fim`, inclusive? */
export function entregaNoPeriodo(deliveryDate: string | null | undefined, inicio: string, fim: string): boolean {
  const dia = diaLocalDe(deliveryDate);
  return dia !== null && dia >= inicio && dia <= fim;
}

export interface SemanaDoPeriodo {
  /** Primeiro dia (AAAA-MM-DD). */
  inicio: string;
  /** Último dia, inclusive (AAAA-MM-DD). */
  fim: string;
  dias: number;
}

/** Quebra o período em blocos de 7 dias a partir do início; o último pode ter menos. */
export function semanasDoPeriodo(inicio: string, fim: string): SemanaDoPeriodo[] {
  const semanas: SemanaDoPeriodo[] = [];
  let atual = inicio;
  while (atual <= fim) {
    const fimSemana = somarDias(atual, 6);
    const ultimo = fimSemana > fim ? fim : fimSemana;
    const dias = Math.round((Date.parse(`${ultimo}T00:00:00Z`) - Date.parse(`${atual}T00:00:00Z`)) / 86_400_000) + 1;
    semanas.push({ inicio: atual, fim: ultimo, dias });
    atual = somarDias(ultimo, 1);
  }
  return semanas;
}

/** Kg entregues em cada semana (mesmo corte por dia local do resto do relatório). */
export function kgPorSemana(
  registros: ReadonlyArray<{ delivery_date: string; amount_delivered_kg: number }>,
  semanas: ReadonlyArray<SemanaDoPeriodo>,
): number[] {
  const kg = semanas.map(() => 0);
  for (const r of registros) {
    const dia = diaLocalDe(r.delivery_date);
    if (!dia) continue;
    const i = semanas.findIndex((s) => dia >= s.inicio && dia <= s.fim);
    if (i >= 0) kg[i] += Number(r.amount_delivered_kg) || 0;
  }
  return kg;
}
