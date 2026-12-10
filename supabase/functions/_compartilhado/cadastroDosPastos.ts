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
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './adaptadores/ambiente.ts';
import { criarClienteDoServidor } from './adaptadores/clienteDoServidor.ts';
import { criarLeitorDoUsuarioSupabase } from './adaptadores/leitorDoUsuarioSupabase.ts';
import { criarLeitorDePastagemSupabase, criarLeitorDeRebanhoSupabase } from './adaptadores/leitoresDoNucleoSupabase.ts';
import {
  criarLeitorDosRetirosSupabase,
  criarRepositorioDePastosSupabase,
} from './adaptadores/repositorioDePastosSupabase.ts';
import { relogioDoServidor } from './adaptadores/relogio.ts';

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

export function comporCadastroDosPastos(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDoCadastroDosPastos {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarCadastroDosPastos(criarLeitorDoUsuarioSupabase(cliente), {
    pastagem: criarLeitorDePastagemSupabase(cliente),
    cadastro: criarLeitorDosRetirosSupabase(cliente),
    rebanho: criarLeitorDeRebanhoSupabase(cliente),
    relogio: relogioDoServidor,
    pastosDoModo: (modo) => criarRepositorioDePastosSupabase(cliente, modo),
  });
}
