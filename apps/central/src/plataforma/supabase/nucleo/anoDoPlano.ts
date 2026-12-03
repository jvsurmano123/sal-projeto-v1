import type { Relogio } from '@central/aplicacao';
import { paraDiaDaFazenda, type Fuso } from '@central/dominio';

const DIGITOS_DO_ANO = 4;

export type RelogioDaFazenda = {
  readonly relogio: Relogio;
  readonly lerFuso: (fazendaId: string) => Promise<Fuso>;
};

export async function anoDoProximoPlano({ relogio, lerFuso }: RelogioDaFazenda, fazendaId: string) {
  try {
    const hoje = paraDiaDaFazenda(relogio.agora(), await lerFuso(fazendaId));
    return Number(hoje.slice(0, DIGITOS_DO_ANO)) + 1;
  } catch {
    return undefined;
  }
}

export function safraDoAnoDoPlano(ano: number) {
  return `${String(ano - 1)}/${String(ano).slice(2)}`;
}
