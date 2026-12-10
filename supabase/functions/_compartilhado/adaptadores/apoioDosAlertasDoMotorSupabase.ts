import type { DiaDaFazenda } from '@central/dominio';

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
