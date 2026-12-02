import type { Marca } from './marca.ts';
import { criarNumeroMarcado, ehPositivo, type ErroDeNumero } from './numeroMarcado.ts';
import type { Resultado } from './resultado.ts';

export type Hectares = Marca<number, 'Hectares'>;

export type ErroDeHectares = ErroDeNumero<'hectares_invalidos'>;

export function criarHectares(informado: number): Resultado<Hectares, ErroDeHectares> {
  return criarNumeroMarcado<'Hectares', 'hectares_invalidos'>(informado, ehPositivo, 'hectares_invalidos');
}
