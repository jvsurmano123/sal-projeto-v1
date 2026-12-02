import type { Marca } from './marca.ts';
import { criarNumeroMarcado, ehInteiroNaoNegativo, type ErroDeNumero } from './numeroMarcado.ts';
import type { Resultado } from './resultado.ts';

export const DIAS_DO_ANO = 365;

export const DIAS_MEDIOS_DO_MES = 30.42;

export type Dias = Marca<number, 'Dias'>;

export type ErroDeDias = ErroDeNumero<'dias_invalidos'>;

export function criarDias(informado: number): Resultado<Dias, ErroDeDias> {
  return criarNumeroMarcado<'Dias', 'dias_invalidos'>(informado, ehInteiroNaoNegativo, 'dias_invalidos');
}
