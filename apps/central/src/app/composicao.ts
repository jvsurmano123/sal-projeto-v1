import {
  criarConfirmarConfiguracaoDoSegundoFator,
  criarConfirmarSegundoFator,
  criarEntrarNaCentral,
  criarUsarCodigoDeReserva,
  criarVerificarAcessoACentral,
  type Autenticador,
  type ConfiancaNoAparelho,
  type LeitorDeNutricao,
  type LeitorDePadroes,
  type LeitorDePapeisNaEquipeMaxima,
  type LeitorDePastagem,
  type LeitorDeRebanho,
  type Relogio,
  type SegundoFator,
} from '@central/aplicacao';
import { criarConfiancaNoAparelho } from '../plataforma/confiancaNoAparelho';
import { relogioDoAparelho } from '../plataforma/relogio';
import { criarAutenticadorSupabase } from '../plataforma/supabase/autenticadorSupabase';
import { criarClienteSupabase, type ClienteSupabase } from '../plataforma/supabase/clienteSupabase';
import { criarLeitoresDoNucleoSupabase } from '../plataforma/supabase/leitoresDoNucleoSupabase';
import { criarLeitorDePapeisSupabase } from '../plataforma/supabase/leitorDePapeisSupabase';
import { criarSegundoFatorSupabase } from '../plataforma/supabase/segundoFatorSupabase';
import type { Ambiente } from './ambiente';
import type { EstadoDaFlag } from './flags';

export type AdaptadoresDaCentral = {
  readonly autenticador: Autenticador;
  readonly papeis: LeitorDePapeisNaEquipeMaxima;
  readonly segundoFator: SegundoFator;
  readonly confianca: ConfiancaNoAparelho;
  readonly relogio: Relogio;
};

export function ligarCasosDeUso(adaptadores: AdaptadoresDaCentral) {
  const { autenticador, papeis, segundoFator } = adaptadores;
  return {
    entrarNaCentral: criarEntrarNaCentral({ autenticador, papeis }),
    verificarAcessoACentral: criarVerificarAcessoACentral(adaptadores),
    iniciarConfiguracaoDoSegundoFator: segundoFator.iniciarConfiguracao,
    confirmarConfiguracaoDoSegundoFator: criarConfirmarConfiguracaoDoSegundoFator({ autenticador, segundoFator }),
    gerarCodigosDeReserva: segundoFator.gerarCodigosDeReserva,
    confirmarSegundoFator: criarConfirmarSegundoFator(adaptadores),
    usarCodigoDeReserva: criarUsarCodigoDeReserva({ autenticador, segundoFator }),
    sairDaCentral: autenticador.sair,
    observarFimDaSessao: autenticador.observarFimDaSessao,
  };
}

export function comporCasosDeUso(ambiente: Ambiente, armazenamento: Storage) {
  const cliente = criarClienteSupabase(ambiente.supabase);
  return ligarCasosDeUso({
    autenticador: criarAutenticadorSupabase(cliente, armazenamento),
    papeis: criarLeitorDePapeisSupabase(cliente),
    segundoFator: criarSegundoFatorSupabase(cliente),
    confianca: criarConfiancaNoAparelho(armazenamento),
    relogio: relogioDoAparelho,
  });
}

export type CasosDeUso = ReturnType<typeof ligarCasosDeUso>;

export type PortasDeLeituraDoNucleo = {
  readonly pastagem: LeitorDePastagem;
  readonly padroes: LeitorDePadroes;
  readonly rebanho: LeitorDeRebanho;
  readonly nutricao: LeitorDeNutricao;
};

export function escolherLeitoresDoNucleo(
  nucleo: EstadoDaFlag,
  criarReais: () => PortasDeLeituraDoNucleo,
): Partial<PortasDeLeituraDoNucleo> {
  if (nucleo === 'desligada') {
    return {};
  }
  const { pastagem, padroes, rebanho, nutricao } = criarReais();
  return { pastagem, padroes, rebanho, nutricao };
}

export function leitoresReaisDoNucleo(
  nucleo: EstadoDaFlag,
  cliente: ClienteSupabase,
): Partial<PortasDeLeituraDoNucleo> {
  return escolherLeitoresDoNucleo(nucleo, () => criarLeitoresDoNucleoSupabase(cliente));
}
