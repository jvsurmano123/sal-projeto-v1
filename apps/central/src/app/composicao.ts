import {
  criarAbrirFazendaDaCarteira,
  criarAjustarParametrosDoPasto,
  criarConferirAjusteDoPasto,
  criarConsultarPastos,
  criarLerUsuarioNaFazenda,
  criarRegistrarVedacao,
  criarConfirmarConfiguracaoDoSegundoFator,
  criarConsultarCarteira,
  criarConfirmarSegundoFator,
  criarEntrarNaCentral,
  criarUsarCodigoDeReserva,
  criarVerificarAcessoACentral,
  type Autenticador,
  type ConfiancaNoAparelho,
  type LeitorDaCarteira,
  type LeitorDeVinculosNaFazenda,
  type LeitorDePapeisNaEquipeMaxima,
  type Relogio,
  type SegundoFator,
} from '@central/aplicacao';
import {
  criarPastosDaFazendaExemploEmMemoria,
  criarVinculosDeConsultorResponsavelEmMemoria,
} from '@central/aplicacao/testes';
import { criarConfiancaNoAparelho } from '../plataforma/confiancaNoAparelho';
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
  readonly vinculos: LeitorDeVinculosNaFazenda;
  readonly pastagem: AdaptadoresDaPastagem;
};

export type AdaptadoresDaPastagem = ReturnType<typeof criarPastosDaFazendaExemploEmMemoria>;

function ligarCasosDeUsoDosPastos({ relogio, pastagem }: Pick<AdaptadoresDaCentral, 'relogio' | 'pastagem'>) {
  const { pastagem: cadastro, padroes, rebanho, cadastroDaPastagem, padraoDoPasto } = pastagem;
  return {
    consultarPastos: criarConsultarPastos({
      pastagem: cadastro,
      padroes,
      rebanho,
      relogio,
      cadastro: cadastroDaPastagem,
    }),
    conferirAjusteDoPasto: criarConferirAjusteDoPasto({ cadastro, padroes: padraoDoPasto }),
    ajustarParametrosDoPasto: criarAjustarParametrosDoPasto({ cadastro, padroes: padraoDoPasto, relogio }),
    registrarVedacao: criarRegistrarVedacao({ cadastro, relogio }),
  };
}

export function ligarCasosDeUso(adaptadores: AdaptadoresDaCentral) {
  const { autenticador, papeis, segundoFator, carteira, vinculos } = adaptadores;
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
    lerUsuarioNaFazenda: criarLerUsuarioNaFazenda({ autenticador, vinculos }),
    ...ligarCasosDeUsoDosPastos(adaptadores),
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
    carteira: criarLeitorDaCarteiraSupabase(cliente),
    vinculos: criarVinculosDeConsultorResponsavelEmMemoria(),
    pastagem: criarPastosDaFazendaExemploEmMemoria(),
  });
}

export type CasosDeUso = ReturnType<typeof ligarCasosDeUso>;
