import {
  criarAbrirFazendaDaCarteira,
  criarAjustarPadraoDaFazenda,
  criarConsultarForrageiras,
  criarConsultarPadraoDeManejo,
  criarConsultarPadraoDeManejoDaFazenda,
  criarEditarForrageiras,
  criarEditarPadraoDeManejo,
  criarPublicarForrageiras,
  criarLerUsuarioDaSessao,
  criarPublicarPadrao,
  criarConfirmarConfiguracaoDoSegundoFator,
  criarConsultarCarteira,
  criarConfirmarSegundoFator,
  criarEntrarNaCentral,
  criarUsarCodigoDeReserva,
  criarVerificarAcessoACentral,
  type Autenticador,
  type ConfiancaNoAparelho,
  type LeitorDaCarteira,
  type LeitorDePapeisNaEquipeMaxima,
  type LeitorDoUsuarioParaAutorizar,
  type Relogio,
  type RepositorioDasForrageiras,
  type RepositorioDeAjustesDaFazenda,
  type RepositorioDoPadraoDeManejo,
  type SegundoFator,
} from '@central/aplicacao';
import { criarConfiancaNoAparelho } from '../plataforma/confiancaNoAparelho';
import { criarLeitorDoUsuarioPelaCarteira } from '../plataforma/memoria/leitorDoUsuarioPelaCarteira.ts';
import { criarPadroesDaFazendaExemplo } from '../plataforma/memoria/padroesDaFazendaExemplo.ts';
import { relogioDoAparelho } from '../plataforma/relogio';
import { criarAutenticadorSupabase } from '../plataforma/supabase/autenticadorSupabase';
import { criarClienteSupabase } from '../plataforma/supabase/clienteSupabase';
import { criarLeitorDaCarteiraSupabase } from '../plataforma/supabase/leitorDaCarteiraSupabase.ts';
import { criarLeitorDePapeisSupabase } from '../plataforma/supabase/leitorDePapeisSupabase';
import { criarSegundoFatorSupabase } from '../plataforma/supabase/segundoFatorSupabase';
import type { Ambiente } from './ambiente';

export type AdaptadoresDaCentral = {
  readonly autenticador: Autenticador;
  readonly papeis: LeitorDePapeisNaEquipeMaxima;
  readonly segundoFator: SegundoFator;
  readonly confianca: ConfiancaNoAparelho;
  readonly relogio: Relogio;
  readonly carteira: LeitorDaCarteira;
  readonly usuarios: LeitorDoUsuarioParaAutorizar;
  readonly padroes: RepositorioDoPadraoDeManejo;
  readonly ajustes: RepositorioDeAjustesDaFazenda;
  readonly forrageiras: RepositorioDasForrageiras;
};

function ligarPadroesMaxima(adaptadores: AdaptadoresDaCentral) {
  const { autenticador, usuarios, padroes, ajustes, forrageiras, relogio } = adaptadores;
  return {
    lerUsuarioDaSessao: criarLerUsuarioDaSessao({ autenticador, usuarios }),
    consultarPadraoDeManejo: criarConsultarPadraoDeManejo({ padroes }),
    editarPadraoDeManejo: criarEditarPadraoDeManejo({ padroes }),
    publicarPadrao: criarPublicarPadrao({ padroes, relogio }),
    consultarForrageiras: criarConsultarForrageiras({ padroes, forrageiras }),
    editarForrageiras: criarEditarForrageiras({ forrageiras }),
    publicarForrageiras: criarPublicarForrageiras({ forrageiras, relogio }),
    consultarPadraoDeManejoDaFazenda: criarConsultarPadraoDeManejoDaFazenda({ padroes, ajustes }),
    ajustarPadraoDaFazenda: criarAjustarPadraoDaFazenda({ padroes, ajustes, relogio }),
  };
}

export function ligarCasosDeUso(adaptadores: AdaptadoresDaCentral) {
  const { autenticador, papeis, segundoFator, carteira } = adaptadores;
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
    consultarCarteira: criarConsultarCarteira({ autenticador, carteira }),
    abrirFazendaDaCarteira: criarAbrirFazendaDaCarteira({ autenticador, carteira }),
    ...ligarPadroesMaxima(adaptadores),
  };
}

export type PadroesEmMemoria = ReturnType<typeof criarPadroesDaFazendaExemplo>;

export function criarPadroesEmMemoria(): PadroesEmMemoria {
  return criarPadroesDaFazendaExemplo();
}

export function ligarPadroesEmMemoria(
  papeis: LeitorDePapeisNaEquipeMaxima,
  carteira: LeitorDaCarteira,
  padroes: PadroesEmMemoria = criarPadroesEmMemoria(),
) {
  return { usuarios: criarLeitorDoUsuarioPelaCarteira({ papeis, carteira }), ...padroes };
}

export function comporCasosDeUso(ambiente: Ambiente, armazenamento: Storage) {
  const cliente = criarClienteSupabase(ambiente.supabase);
  const papeis = criarLeitorDePapeisSupabase(cliente);
  const carteira = criarLeitorDaCarteiraSupabase(cliente);
  return ligarCasosDeUso({
    autenticador: criarAutenticadorSupabase(cliente, armazenamento),
    papeis,
    segundoFator: criarSegundoFatorSupabase(cliente),
    confianca: criarConfiancaNoAparelho(armazenamento),
    relogio: relogioDoAparelho,
    carteira,
    ...ligarPadroesEmMemoria(papeis, carteira),
  });
}

export type CasosDeUso = ReturnType<typeof ligarCasosDeUso>;
