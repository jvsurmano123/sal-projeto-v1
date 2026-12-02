import type { Marca } from '../compartilhado/marca.ts';
import { criarNumeroMarcado, type ErroDeNumero, type RegraDoNumero } from '../compartilhado/numeroMarcado.ts';
import type { Resultado } from '../compartilhado/resultado.ts';

export const CONSUMO_MINIMO_DO_PAN = 1;
export const CONSUMO_MAXIMO_DO_PAN = 5000;

export type GramasPorCabecaDia = Marca<number, 'GramasPorCabecaDia'>;

export type ErroDeGramasPorCabecaDia = ErroDeNumero<'gramas_por_cabeca_dia_invalidas'>;

const ehConsumoDoPan: RegraDoNumero = (informado) =>
  Number.isInteger(informado) && informado >= CONSUMO_MINIMO_DO_PAN && informado <= CONSUMO_MAXIMO_DO_PAN;

export function criarGramasPorCabecaDia(informado: number): Resultado<GramasPorCabecaDia, ErroDeGramasPorCabecaDia> {
  return criarNumeroMarcado<'GramasPorCabecaDia', 'gramas_por_cabeca_dia_invalidas'>(
    informado,
    ehConsumoDoPan,
    'gramas_por_cabeca_dia_invalidas',
  );
}
