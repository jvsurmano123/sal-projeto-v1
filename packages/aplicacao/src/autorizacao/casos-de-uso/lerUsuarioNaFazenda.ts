import { falha, type Resultado, type UsuarioParaAutorizar } from '@central/dominio';
import type { Autenticador, FalhaDeConexao, LeitorDeVinculosNaFazenda } from '../portas.ts';

export type ErroDoUsuarioNaFazenda = FalhaDeConexao | { readonly codigo: 'sem_sessao' };

export type DependenciasDoUsuarioNaFazenda = {
  readonly autenticador: Autenticador;
  readonly vinculos: LeitorDeVinculosNaFazenda;
};

export function criarLerUsuarioNaFazenda(dependencias: DependenciasDoUsuarioNaFazenda) {
  return async function lerUsuarioNaFazenda(
    fazendaId: string,
  ): Promise<Resultado<UsuarioParaAutorizar, ErroDoUsuarioNaFazenda>> {
    const estado = await dependencias.autenticador.lerSessao();
    if (estado.tipo !== 'ativa') return falha({ codigo: 'sem_sessao' });
    return dependencias.vinculos.lerUsuarioNaFazenda(estado.sessao.usuarioId, fazendaId);
  };
}
