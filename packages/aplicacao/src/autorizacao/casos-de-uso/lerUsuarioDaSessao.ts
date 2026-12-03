import { falha, type Resultado, type UsuarioParaAutorizar } from '@central/dominio';
import type { Autenticador, FalhaDeConexao, LeitorDoUsuarioParaAutorizar } from '../portas.ts';

export type ErroDeLerUsuarioDaSessao = FalhaDeConexao | { readonly codigo: 'sem_sessao' };

export type DependenciasDeLerUsuarioDaSessao = {
  readonly autenticador: Autenticador;
  readonly usuarios: LeitorDoUsuarioParaAutorizar;
};

export function criarLerUsuarioDaSessao(dependencias: DependenciasDeLerUsuarioDaSessao) {
  return async function lerUsuarioDaSessao(): Promise<Resultado<UsuarioParaAutorizar, ErroDeLerUsuarioDaSessao>> {
    const estado = await dependencias.autenticador.lerSessao();
    if (estado.tipo !== 'ativa') return falha({ codigo: 'sem_sessao' });
    return dependencias.usuarios.lerUsuario(estado.sessao.usuarioId);
  };
}
