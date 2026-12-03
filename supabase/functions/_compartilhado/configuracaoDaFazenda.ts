import { criarExecutarComando, type Relogio, type RepositorioDaGestao } from '@central/aplicacao';
import { decidirConfiguracaoDaFazenda, type ConfiguracaoDaFazenda } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type DependenciasDaConfiguracaoDaFazenda = {
  readonly configuracoes: RepositorioDaGestao<ConfiguracaoDaFazenda>;
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly relogio: Relogio;
};

export function ligarConfiguracaoDaFazenda(dependencias: DependenciasDaConfiguracaoDaFazenda) {
  const { configuracoes, relogio, lerUsuarioParaAutorizar } = dependencias;
  return {
    lerUsuarioParaAutorizar,
    executarConfiguracao: criarExecutarComando({
      repositorio: configuracoes,
      decidir: decidirConfiguracaoDaFazenda,
      relogio,
    }),
  };
}

export type ServidorDaConfiguracaoDaFazenda = ReturnType<typeof ligarConfiguracaoDaFazenda>;
