import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { marcar } from '../compartilhado/marca.ts';
import type { Dias } from '../compartilhado/dias.ts';
import type { MesDoAno } from '../compartilhado/mesDoAno.ts';

const FEVEREIRO = 2;
const MES_DE_31_DIAS = 31;
const MES_DE_30_DIAS = 30;
const FEVEREIRO_COMUM = 28;
const FEVEREIRO_BISSEXTO = 29;
const ANOS_ENTRE_BISSEXTOS = 4;
const ANOS_DO_SECULO = 100;
const ANOS_DO_CICLO_GREGORIANO = 400;
const DIAS_POR_MES = [
  MES_DE_31_DIAS,
  FEVEREIRO_COMUM,
  MES_DE_31_DIAS,
  MES_DE_30_DIAS,
  MES_DE_31_DIAS,
  MES_DE_30_DIAS,
  MES_DE_31_DIAS,
  MES_DE_31_DIAS,
  MES_DE_30_DIAS,
  MES_DE_31_DIAS,
  MES_DE_30_DIAS,
  MES_DE_31_DIAS,
] as const;

function ehBissexto(ano: number): boolean {
  return (ano % ANOS_ENTRE_BISSEXTOS === 0 && ano % ANOS_DO_SECULO !== 0) || ano % ANOS_DO_CICLO_GREGORIANO === 0;
}

export function diasDoMes(ano: number, mes: MesDoAno): Dias {
  if (mes === FEVEREIRO && ehBissexto(ano)) {
    return marcar<number, 'Dias'>(FEVEREIRO_BISSEXTO);
  }
  const dias = DIAS_POR_MES[mes - 1];
  if (dias === undefined) {
    throw new ErroInterno(`Mês do ano fora de 1 a 12: ${String(mes)}`);
  }
  return marcar<number, 'Dias'>(dias);
}
