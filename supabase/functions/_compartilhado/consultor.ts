import {
  criarAbrirFazenda,
  criarGravarSaldoInicialDaImplantacao,
  criarExecutarComando,
  type Relogio,
  type RepositorioDaAberturaDaFazenda,
  type RepositorioDoSaldoInicial,
  type RepositorioDaGestao,
} from '@central/aplicacao';
import {
  decidirClienteNovo,
  decidirDespesa,
  decidirImplantacao,
  type ClienteNovo,
  type DespesaDoConsultor,
  type LoteDaImplantacao,
  type RetiroDaImplantacao,
} from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type RepositoriosDoConsultor = {
  readonly despesas: RepositorioDaGestao<DespesaDoConsultor>;
  readonly clientes: RepositorioDaGestao<ClienteNovo>;
  readonly implantacao: RepositorioDaGestao<RetiroDaImplantacao | LoteDaImplantacao>;
  readonly aberturas: RepositorioDaAberturaDaFazenda;
  readonly saldosIniciais: RepositorioDoSaldoInicial;
};

export type DependenciasDoConsultor = RepositoriosDoConsultor & {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly relogio: Relogio;
};

export function ligarConsultor(dependencias: DependenciasDoConsultor) {
  const { relogio, lerUsuarioParaAutorizar } = dependencias;
  return {
    lerUsuarioParaAutorizar,
    executarDespesa: criarExecutarComando({ repositorio: dependencias.despesas, decidir: decidirDespesa, relogio }),
    executarClienteNovo: criarExecutarComando({
      repositorio: dependencias.clientes,
      decidir: decidirClienteNovo,
      relogio,
    }),
    executarImplantacao: criarExecutarComando({
      repositorio: dependencias.implantacao,
      decidir: decidirImplantacao,
      relogio,
    }),
    abrirFazenda: criarAbrirFazenda({ repositorio: dependencias.aberturas }),
    gravarSaldoInicial: criarGravarSaldoInicialDaImplantacao({ repositorio: dependencias.saldosIniciais }),
  };
}

export type ServidorDoConsultor = ReturnType<typeof ligarConsultor>;
