import type { FichaDaBatida } from '@central/contratos';
import { gerarPdfDaFichaDaBatida } from './adaptadores/pdf-da-entrega/fichaDaBatida.ts';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type ServidorDasFichas = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly gerarFicha: (ficha: FichaDaBatida) => Promise<Uint8Array>;
};

export function ligarFichasDoCampo(lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar): ServidorDasFichas {
  return { lerUsuarioParaAutorizar, gerarFicha: gerarPdfDaFichaDaBatida };
}
