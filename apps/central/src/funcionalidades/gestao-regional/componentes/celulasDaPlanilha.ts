import { nomeDaPlanilha } from '../../comum/exportacao/planilha.ts';

export const SEM_BASE = 'sem base';

export function numeroOuSemBase(valor: number | null): number | string {
  return valor === null ? SEM_BASE : valor;
}

function trechoDoNome(texto: string): string {
  return texto
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '');
}

export function nomeDaPlanilhaDaGestao(base: string, periodo: string): string {
  const trecho = trechoDoNome(periodo);
  return trecho === '' ? `${base}.xlsx` : nomeDaPlanilha(base, trecho);
}
