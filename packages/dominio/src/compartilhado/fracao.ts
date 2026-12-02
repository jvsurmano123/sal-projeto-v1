import type { Marca } from './marca.ts';
import { criarNumeroMarcado, ehFracao, type ErroDeNumero } from './numeroMarcado.ts';
import type { Resultado } from './resultado.ts';

export type Fracao = Marca<number, 'Fracao'>;

export type ErroDeFracao = ErroDeNumero<'fracao_invalida'>;

export function criarFracao(informado: number): Resultado<Fracao, ErroDeFracao> {
  return criarNumeroMarcado<'Fracao', 'fracao_invalida'>(informado, ehFracao, 'fracao_invalida');
}
