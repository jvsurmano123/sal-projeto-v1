import type { Marca } from '../compartilhado/marca.ts';
import { criarNumeroMarcado, type ErroDeNumero, type RegraDoNumero } from '../compartilhado/numeroMarcado.ts';
import type { Resultado } from '../compartilhado/resultado.ts';

const CONSUMO_MINIMO = 1;
const CONSUMO_MAXIMO = 5000;

export type GramasPorCabecaDia = Marca<number, 'GramasPorCabecaDia'>;

export type ErroDeGramasPorCabecaDia = ErroDeNumero<'gramas_por_cabeca_dia_invalidas'>;

const ehConsumoDoPan: RegraDoNumero = (informado) =>
  Number.isInteger(informado) && informado >= CONSUMO_MINIMO && informado <= CONSUMO_MAXIMO;

export function criarGramasPorCabecaDia(informado: number): Resultado<GramasPorCabecaDia, ErroDeGramasPorCabecaDia> {
  return criarNumeroMarcado<'GramasPorCabecaDia', 'gramas_por_cabeca_dia_invalidas'>(
    informado,
    ehConsumoDoPan,
    'gramas_por_cabeca_dia_invalidas',
  );
}
