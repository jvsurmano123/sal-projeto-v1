import { marcar, type Marca } from './marca.ts';
import { falha, sucesso, type Resultado } from './resultado.ts';

export type ErroDeNumero<C extends string> = { readonly codigo: C; readonly informado: number };

export type RegraDoNumero = (informado: number) => boolean;

export const ehFracao: RegraDoNumero = (informado) => Number.isFinite(informado) && informado >= 0 && informado <= 1;

export const ehNaoNegativo: RegraDoNumero = (informado) => Number.isFinite(informado) && informado >= 0;

export const ehPositivo: RegraDoNumero = (informado) => Number.isFinite(informado) && informado > 0;

export const ehInteiroNaoNegativo: RegraDoNumero = (informado) => Number.isSafeInteger(informado) && informado >= 0;

export const ehInteiroPositivo: RegraDoNumero = (informado) => Number.isSafeInteger(informado) && informado > 0;

export type RegrasDosCampos<C extends string> = ReadonlyArray<readonly [C, RegraDoNumero]>;

export function encontrarCampoInvalido<C extends string>(
  informado: Readonly<Record<C, number>>,
  regras: RegrasDosCampos<C>,
): C | undefined {
  return regras.find(([campo, regra]) => !regra(informado[campo]))?.[0];
}

export function criarNumeroMarcado<M extends string, C extends string>(
  informado: number,
  regra: RegraDoNumero,
  codigo: C,
): Resultado<Marca<number, M>, ErroDeNumero<C>> {
  if (!regra(informado)) {
    return falha({ codigo, informado });
  }
  return sucesso(marcar<number, M>(informado === 0 ? 0 : informado));
}
