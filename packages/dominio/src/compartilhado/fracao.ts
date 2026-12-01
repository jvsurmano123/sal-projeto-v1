import type { Marca } from './marca';
import { criarNumeroMarcado, ehFracao, type ErroDeNumero } from './numeroMarcado';
import type { Resultado } from './resultado';

export type Fracao = Marca<number, 'Fracao'>;

export type ErroDeFracao = ErroDeNumero<'fracao_invalida'>;

export function criarFracao(informado: number): Resultado<Fracao, ErroDeFracao> {
  return criarNumeroMarcado<'Fracao', 'fracao_invalida'>(informado, ehFracao, 'fracao_invalida');
}
