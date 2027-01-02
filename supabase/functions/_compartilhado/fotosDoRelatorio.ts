import { criarGuardarFotoDoRelatorio, type DependenciasDeGuardarFotoDoRelatorio } from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type ServidorDasFotosDoRelatorio = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly guardarFoto: ReturnType<typeof criarGuardarFotoDoRelatorio>;
};

export function ligarFotosDoRelatorio(
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
  dependencias: DependenciasDeGuardarFotoDoRelatorio,
): ServidorDasFotosDoRelatorio {
  return { lerUsuarioParaAutorizar, guardarFoto: criarGuardarFotoDoRelatorio(dependencias) };
}
