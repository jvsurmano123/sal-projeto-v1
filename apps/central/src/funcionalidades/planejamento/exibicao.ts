import type { EpocaDoPlanejamento } from '@central/aplicacao';
import type { MesDoAno, OrigemDoPeso } from '@central/dominio';

const PREFIXO_ESTIMADO = '≈ ';
const MENOS = '−';
const CEM = 100;
const QUILOS_POR_TONELADA = 1000;
const DIGITOS_DO_ANO_CURTO = 2;

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'] as const;

const MESES_POR_EXTENSO = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

export function comOrigem(texto: string, origem: OrigemDoPeso): string {
  return origem === 'estimado' ? `${PREFIXO_ESTIMADO}${texto}` : texto;
}

function trocarMenos(texto: string): string {
  return texto.replace('-', MENOS);
}

export function inteiro(valor: number): string {
  return trocarMenos(Math.round(valor).toLocaleString('pt-BR'));
}

export function decimal(valor: number, casas: number): string {
  return trocarMenos(valor.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas }));
}

export function percentual(fracao: number, casas = 1): string {
  return `${decimal(fracao * CEM, casas)}%`;
}

export function toneladas(quilos: number): number {
  return quilos / QUILOS_POR_TONELADA;
}

export function comSinal(valor: number): string {
  const arredondado = Math.round(valor);
  return arredondado > 0 ? `+${inteiro(arredondado)}` : inteiro(arredondado);
}

export function mesCurto(mes: MesDoAno | number): string {
  return MESES_CURTOS[mes - 1] ?? '';
}

export function mesPorExtenso(mes: MesDoAno | number): string {
  return MESES_POR_EXTENSO[mes - 1] ?? '';
}

export function anoDoMes(mes: number, ano: number, primeiroMes: number): number {
  return mes >= primeiroMes ? ano : ano + 1;
}

export function safra(ano: number): string {
  return `${String(ano)}/${String(ano + 1).slice(-DIGITOS_DO_ANO_CURTO)}`;
}

export function periodoDaEpoca(epoca: EpocaDoPlanejamento, ano: number, primeiroMes: number): string {
  const primeiro = epoca.meses[0];
  const ultimo = epoca.meses.at(-1);
  if (primeiro === undefined || ultimo === undefined) return '';
  const inicio = `${mesCurto(primeiro)} ${String(anoDoMes(primeiro, ano, primeiroMes))}`;
  const fim = `${mesCurto(ultimo)} ${String(anoDoMes(ultimo, ano, primeiroMes))}`;
  return `${inicio} a ${fim} · ${String(epoca.diasDaEpoca)} dias`;
}

export function dataCurta(dia: string): string {
  const [, mes = '', diaDoMes = ''] = dia.split('-');
  return `${diaDoMes}/${mes}`;
}
