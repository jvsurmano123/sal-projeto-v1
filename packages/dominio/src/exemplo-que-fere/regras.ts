import { z } from 'zod';
import type { Lote } from '@central/dominio/src/index';

type Situacao = 'aceito' | 'em_revisao';

export const dados = z;

export const ler = (valor: any): unknown => valor;

export const converter = (valor: unknown): string => valor as string;

export const primeiro = (lista: readonly string[]): string => lista[0]!;

export const rotular = (situacao: Situacao): string => {
  switch (situacao) {
    case 'aceito':
      return 'Aceito';
  }
  return '';
};

export const publicar = (id: string, ehRascunho: boolean): string => (ehRascunho ? id : '');

export const pesar = (kg: number): number => kg / 450;

export const ajustar = (lote: { cabecas: number }): number => {
  lote.cabecas = 0;
  if (lote.cabecas) {
    return 1;
  } else {
    return 0;
  }
};

export const agora = (): number => Date.now() + new Date().getTime();

export const gerarId = (): string => crypto.randomUUID();

export const lerJanela = (): unknown => window;

export const somar = (a: number, b: number, c: number, d: number): number => {
  if (a) {
    if (b) {
      if (c) {
        if (d) {
          return d;
        }
      }
    }
  }
  return a;
};

export type { Lote };

export default somar;
