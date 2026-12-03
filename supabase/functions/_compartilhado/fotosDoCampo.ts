import { criarGuardarFoto, type RepositorioDasFotos } from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type ServidorDasFotos = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly guardarFoto: ReturnType<typeof criarGuardarFoto>;
};

export function ligarFotosDoCampo(
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
  fotos: RepositorioDasFotos,
): ServidorDasFotos {
  return { lerUsuarioParaAutorizar, guardarFoto: criarGuardarFoto({ fotos }) };
}
