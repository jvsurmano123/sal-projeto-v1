/**
 * Datas no fuso do aparelho.
 *
 * `new Date().toISOString()` está em UTC: no Brasil, depois das 21h ele já
 * devolve o dia seguinte. E `new Date('AAAA-MM-DD')` é lido como meia-noite
 * UTC, que no Brasil cai no dia anterior. Estas funções evitam os dois erros.
 */

function doisDigitos(n: number): string {
  return String(n).padStart(2, '0');
}

/** Dia local no formato AAAA-MM-DD (o valor de um `<input type="date">`). */
export function diaLocal(data: Date = new Date()): string {
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

/** Hoje, no fuso do aparelho, como AAAA-MM-DD. */
export function hojeLocal(): string {
  return diaLocal(new Date());
}

/** Lê AAAA-MM-DD como meia-noite local (não UTC). Devolve `null` se inválido. */
export function lerDiaLocal(dia: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dia ?? '');
  if (!m) return null;
  const data = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(data.getTime()) ? null : data;
}

/**
 * Dia local (AAAA-MM-DD) de um timestamp do banco (ISO com fuso) ou de uma data
 * pura (AAAA-MM-DD, devolvida como está).
 */
export function diaLocalDe(valor: string | null | undefined): string | null {
  if (!valor) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? null : diaLocal(data);
}

/** AAAA-MM-DD está depois de hoje (no fuso do aparelho)? */
export function ehDiaFuturo(dia: string | null | undefined): boolean {
  if (!dia) return false;
  return dia > hojeLocal();
}
