import type { FichaDaBatida } from '@central/contratos';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type ServidorDasFichas = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly gerarFicha: (ficha: FichaDaBatida) => Promise<Uint8Array>;
};

export function ligarFichasDoCampo(
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
  gerarFicha: ServidorDasFichas['gerarFicha'],
): ServidorDasFichas {
  return { lerUsuarioParaAutorizar, gerarFicha };
}
