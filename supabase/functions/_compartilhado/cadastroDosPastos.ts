import {
  criarAlterarCadastroDoPasto,
  criarCadastrarPasto,
  criarInativarPastos,
  type LeitorDePastagem,
  type LeitorDeRebanho,
  type LeitorDoCadastroDaPastagem,
  type Relogio,
  type RepositorioDePastos,
} from '@central/aplicacao';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';

export type DependenciasDoCadastroDosPastosNoServidor = {
  readonly pastagem: Pick<LeitorDePastagem, 'lerPastos'>;
  readonly cadastro: Pick<LeitorDoCadastroDaPastagem, 'lerRetiros'>;
  readonly rebanho: LeitorDeRebanho;
  readonly relogio: Relogio;
  readonly pastosDoModo: (modo: 'cadastrar' | 'alterar') => RepositorioDePastos;
};

export type ServidorDoCadastroDosPastos = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly cadastrarPasto: (pastoId: string) => ReturnType<typeof criarCadastrarPasto>;
  readonly alterarCadastroDoPasto: ReturnType<typeof criarAlterarCadastroDoPasto>;
  readonly inativarPastos: ReturnType<typeof criarInativarPastos>;
};

export function ligarCadastroDosPastos(
  lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar,
  { pastosDoModo, ...leitores }: DependenciasDoCadastroDosPastosNoServidor,
): ServidorDoCadastroDosPastos {
  const alterando = { ...leitores, pastos: pastosDoModo('alterar') };
  const cadastrando = { ...leitores, pastos: pastosDoModo('cadastrar') };
  return {
    lerUsuarioParaAutorizar,
    cadastrarPasto: (pastoId) => criarCadastrarPasto({ ...cadastrando, ids: { gerar: () => pastoId } }),
    alterarCadastroDoPasto: criarAlterarCadastroDoPasto(alterando),
    inativarPastos: criarInativarPastos(alterando),
  };
}
