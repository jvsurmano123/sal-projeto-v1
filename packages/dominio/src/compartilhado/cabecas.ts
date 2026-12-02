import type { Marca } from './marca.ts';
import { criarNumeroMarcado, ehInteiroNaoNegativo, type ErroDeNumero } from './numeroMarcado.ts';
import type { Resultado } from './resultado.ts';

export type Cabecas = Marca<number, 'Cabecas'>;

export type ErroDeCabecas = ErroDeNumero<'cabecas_invalidas'>;

export function criarCabecas(informado: number): Resultado<Cabecas, ErroDeCabecas> {
  return criarNumeroMarcado<'Cabecas', 'cabecas_invalidas'>(informado, ehInteiroNaoNegativo, 'cabecas_invalidas');
}
