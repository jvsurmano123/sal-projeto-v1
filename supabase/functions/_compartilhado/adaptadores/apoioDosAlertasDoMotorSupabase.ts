import type { DiaDaFazenda } from '@central/dominio';
import type { Json } from '@central/contratos';

const TAMANHO_DO_ANO = 4;
const INICIO_DO_MES = 5;
const FIM_DO_MES = 7;

export function anoDe(dia: DiaDaFazenda): number {
  return Number(dia.slice(0, TAMANHO_DO_ANO));
}

export function mesDe(dia: DiaDaFazenda): number {
  return Number(dia.slice(INICIO_DO_MES, FIM_DO_MES));
}

export function diaMenosDias(dia: DiaDaFazenda, dias: number): string {
  const data = new Date(`${dia}T00:00:00.000Z`);
  data.setUTCDate(data.getUTCDate() - dias);
  return data.toISOString().slice(0, 10);
}

export function numeroDoPayload(payload: Json, chave: string): number {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return 0;
  const valor = payload[chave];
  return typeof valor === 'number' ? valor : 0;
}

export function textoDoPayload(payload: Json, chave: string): string | null {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return null;
  const valor = payload[chave];
  return typeof valor === 'string' ? valor : null;
}
