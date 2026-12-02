import {
  criarEntrarNaCentral,
  criarVerificarAcessoACentral,
  type Autenticador,
  type LeitorDePapeisNaEquipeMaxima,
} from '@central/aplicacao';
import { criarAutenticadorSupabase } from '../plataforma/supabase/autenticadorSupabase';
import { criarClienteSupabase } from '../plataforma/supabase/clienteSupabase';
import { criarLeitorDePapeisSupabase } from '../plataforma/supabase/leitorDePapeisSupabase';
import type { Ambiente } from './ambiente';

export type AdaptadoresDaCentral = {
  readonly autenticador: Autenticador;
  readonly papeis: LeitorDePapeisNaEquipeMaxima;
};

export function ligarCasosDeUso({ autenticador, papeis }: AdaptadoresDaCentral) {
  return {
    entrarNaCentral: criarEntrarNaCentral({ autenticador, papeis }),
    verificarAcessoACentral: criarVerificarAcessoACentral({ autenticador, papeis }),
    sairDaCentral: autenticador.sair,
    observarFimDaSessao: autenticador.observarFimDaSessao,
  };
}

export function comporCasosDeUso(ambiente: Ambiente, armazenamento: Storage) {
  const cliente = criarClienteSupabase(ambiente.supabase);
  return ligarCasosDeUso({
    autenticador: criarAutenticadorSupabase(cliente, armazenamento),
    papeis: criarLeitorDePapeisSupabase(cliente),
  });
}

export type CasosDeUso = ReturnType<typeof ligarCasosDeUso>;
