import type { FREQUENCIAS_DE_VISITA } from './contrato.ts';

export type FrequenciaDeVisita = (typeof FREQUENCIAS_DE_VISITA)[number];

export const VISITAS_CONTRATADAS_NO_MES: Readonly<Record<FrequenciaDeVisita, number>> = {
  semanal: 4,
  quinzenal: 2,
  mensal: 1,
  bimestral: 0.5,
};

export const DIAS_ENTRE_VISITAS: Readonly<Record<FrequenciaDeVisita, number>> = {
  semanal: 7,
  quinzenal: 15,
  mensal: 30,
  bimestral: 60,
};

export type SituacaoDaFrequencia = 'abaixo' | 'dentro' | 'acima';

export function visitasContratadasNoMes(frequencia: FrequenciaDeVisita): number {
  return VISITAS_CONTRATADAS_NO_MES[frequencia];
}

export function situacaoDaFrequencia(contratadas: number, realizadas: number): SituacaoDaFrequencia {
  if (realizadas < contratadas) return 'abaixo';
  return realizadas > contratadas ? 'acima' : 'dentro';
}

export function diasEntreVisitas(frequencia: FrequenciaDeVisita): number {
  return DIAS_ENTRE_VISITAS[frequencia];
}
