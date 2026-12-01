import { DIAS_DO_ANO } from '../compartilhado/dias';
import type { Fracao } from '../compartilhado/fracao';
import { marcar } from '../compartilhado/marca';
import type { SuporteDoPasto } from './capacidadeDeSuporte';
import type { KgMsPorHa } from './kgMsPorHa';
import type { ParametrosDoPasto } from './parametrosDoPasto';

export type ResiduoFinalDaSeca = { readonly kgMsPorHa: number; readonly alturaEmCm: number };

export type BalancoDeForragemDoAno = {
  readonly forragemConsumida: KgMsPorHa;
  readonly residuoFinalDaSeca: ResiduoFinalDaSeca;
};

export type ForragemDoAno = {
  readonly parametros: ParametrosDoPasto;
  readonly suporte: SuporteDoPasto;
  readonly consumoDoPesoVivo: Fracao;
  readonly coberturaMorta: KgMsPorHa;
};

export function balancoDeForragemDoAno({
  parametros,
  suporte,
  consumoDoPesoVivo,
  coberturaMorta,
}: ForragemDoAno): BalancoDeForragemDoAno {
  const forragemConsumida = suporte.mediaDoAno * DIAS_DO_ANO * consumoDoPesoVivo;
  const residuo = suporte.producaoEfetiva - coberturaMorta - forragemConsumida;
  return {
    forragemConsumida: marcar<number, 'KgMsPorHa'>(forragemConsumida),
    residuoFinalDaSeca: { kgMsPorHa: residuo, alturaEmCm: residuo / parametros.densidadeEmKgMsPorCm },
  };
}
