import { criarGuardarPdfDoContrato, type ArquivoDosContratos, type RepositorioDaGestao } from '@central/aplicacao';
import type { Contrato } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type ServidorDoPdfDosContratos = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly guardarPdfDoContrato: ReturnType<typeof criarGuardarPdfDoContrato>;
};

export function ligarPdfDosContratos(
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
  contratos: Pick<RepositorioDaGestao<Contrato>, 'ler'>,
  arquivos: ArquivoDosContratos,
): ServidorDoPdfDosContratos {
  return { lerUsuarioParaAutorizar, guardarPdfDoContrato: criarGuardarPdfDoContrato({ contratos, arquivos }) };
}
