/**
 * Formatação das telas do Plano tático (datas AAAA-MM-DD e meses AAAA-MM,
 * sempre como dia de calendário: nada de fuso).
 */

import { ANO_MAXIMO, ANO_MINIMO, CABECAS_MAXIMO } from '../lib/limites';

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function doisDigitos(n: number): string {
  return String(n).padStart(2, '0');
}

/** Hoje no relógio do aparelho, AAAA-MM-DD. */
export function hojeLocal(agora: Date = new Date()): string {
  return `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`;
}

/** Mês atual no relógio do aparelho, AAAA-MM. */
export function mesAtualLocal(agora: Date = new Date()): string {
  return hojeLocal(agora).slice(0, 7);
}

/** AAAA-MM-DD que existe no calendário, de 2000 a 2100? */
export function ehDiaValido(dia: string | null | undefined): dia is string {
  if (!dia || !/^\d{4}-\d{2}-\d{2}$/.test(dia)) return false;
  const [a, m, d] = dia.split('-').map(Number);
  if (a < ANO_MINIMO || a > ANO_MAXIMO) return false;
  const data = new Date(Date.UTC(a, m - 1, d));
  return data.getUTCFullYear() === a && data.getUTCMonth() === m - 1 && data.getUTCDate() === d;
}

/** 2026-04-15 → 15/04/2026 */
export function formatarDia(dia: string | null | undefined): string {
  if (!dia) return '—';
  const [a, m, d] = dia.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

/** 2026-04 → abr/2026 */
export function formatarMes(mes: string): string {
  const [a, m] = mes.split('-').map(Number);
  return `${MESES_CURTOS[m - 1]}/${a}`;
}

const inteiro = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const umaCasa = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** 1200 → 1.200 */
export function formatarInteiro(n: number): string {
  return inteiro.format(n);
}

/** 17.333 → 17,3 */
export function formatarUmaCasa(n: number): string {
  return umaCasa.format(n);
}

/** Inteiro de 1 até `maximo` digitado (aceita só dígitos); senão `null`. */
export function lerInteiroPositivo(valor: string, maximo: number = CABECAS_MAXIMO): number | null {
  const v = valor.trim();
  if (!/^\d+$/.test(v)) return null;
  const n = Number(v);
  return n > 0 && n <= maximo ? n : null;
}

/** Decimal positivo digitado (vírgula ou ponto); vazio → `undefined`, inválido → `null`. */
export function lerDecimalPositivo(valor: string): number | null | undefined {
  const v = valor.trim().replace(',', '.');
  if (!v) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}
