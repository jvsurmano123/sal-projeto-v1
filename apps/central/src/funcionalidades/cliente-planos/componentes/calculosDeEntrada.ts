import type { SistemaDaTelaDePlanos } from '@central/aplicacao';

export function lerData(texto: string) {
  const partes = texto.trim().split('/');
  const [dia, mes, ano] = partes.map(Number);
  if (partes.length !== 3 || dia === undefined || mes === undefined || ano === undefined) return undefined;
  const data = new Date(Date.UTC(ano < 100 ? 2000 + ano : ano, mes - 1, dia));
  return Number.isNaN(data.getTime()) ? undefined : data;
}

function doisDigitos(valor: number) {
  return String(valor).padStart(2, '0');
}

export function formatarData(data: Date) {
  return `${doisDigitos(data.getUTCDate())}/${doisDigitos(data.getUTCMonth() + 1)}/${String(data.getUTCFullYear()).slice(2)}`;
}

export function saidaParaAbate(entrada: string, dias: number) {
  const data = lerData(entrada);
  if (data === undefined || !Number.isFinite(dias)) return undefined;
  return formatarData(new Date(data.getTime() + dias * 86_400_000));
}

export function pesoDeSaida(pesoDeEntrada: number, gmd: number, dias: number) {
  const kg = pesoDeEntrada + gmd * dias;
  return { kg, arrobas: kg / 30 };
}

export function decimal(texto: string) {
  return Number(texto.replace(',', '.'));
}

export function pesoInformado(texto: string): number | null | undefined {
  if (texto.trim() === '') return null;
  const peso = decimal(texto);
  return Number.isFinite(peso) && peso > 0 ? peso : undefined;
}

export function diasPadraoDoSistema(sistemas: readonly SistemaDaTelaDePlanos[], id: string) {
  return sistemas.find((sistema) => sistema.id === id)?.diasPadrao ?? null;
}
