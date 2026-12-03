import { decimalPtBr } from '../../cliente/index.ts';

export function reais(valor: number) {
  return `R$ ${decimalPtBr(valor, 2)}`;
}

export function idadeEmMeses(desdeIso: string, hojeIso: string) {
  const [anoA = 0, mesA = 0, diaA = 0] = desdeIso.split('-').map(Number);
  const [anoB = 0, mesB = 0, diaB = 0] = hojeIso.split('-').map(Number);
  const meses = (anoB - anoA) * 12 + (mesB - mesA);
  return diaB < diaA ? meses - 1 : meses;
}

export function lerNumero(texto: string) {
  const valor = Number(texto.replace(',', '.'));
  return texto.trim() === '' || Number.isNaN(valor) ? null : valor;
}

export function reaisCompactos(valor: number) {
  return `R$ ${decimalPtBr(valor, Number.isInteger(valor) ? 0 : 2)}`;
}

export function milReais(valor: number) {
  return `${decimalPtBr(Math.round(valor / 1000), 0)} mil`;
}

export function diaEMes(iso: string) {
  const [, mes = '', dia = ''] = iso.split('-');
  return `${dia}/${mes}`;
}
