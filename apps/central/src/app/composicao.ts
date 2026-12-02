import {
  criarAbrirFazendaDaCarteira,
  criarAnoDoProximoPan,
  criarCriarRascunhoDoPan,
  criarEditarCabecasPlanejadas,
  criarEditarCelulaDoPan,
  criarLerUsuarioNaFazenda,
  criarPreencherComUsoAtual,
  criarPreviaDoUsoAtual,
  criarPublicarPan,
  criarResumoDoPan,
  criarConfirmarConfiguracaoDoSegundoFator,
  criarConsultarCarteira,
  criarConfirmarSegundoFator,
  criarEntrarNaCentral,
  criarUsarCodigoDeReserva,
  criarVerificarAcessoACentral,
  type Autenticador,
  type ConfiancaNoAparelho,
  type LeitorDaCarteira,
  type LeitorDeNutricao,
  type LeitorDePadroesVigentes,
  type LeitorDePapeisNaEquipeMaxima,
  type LeitorDeVinculosNaFazenda,
  type LeitorDoRebanhoAtual,
  type PedidoDoPan,
  type Relogio,
  type RepositorioDoPan,
  type SegundoFator,
} from '@central/aplicacao';
import {
  criarPanDaFazendaExemploEmMemoria,
  criarVinculosDeConsultorResponsavelEmMemoria,
} from '@central/aplicacao/testes';
import { calendarioDasEpocas, type InicioDoCalendario, type Fuso } from '@central/dominio';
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
  readonly pan: AdaptadoresDoPan;
};

export type AdaptadoresDoPan = {
  readonly fuso: Fuso;
  readonly inicioDasEpocas: Omit<InicioDoCalendario, 'ano'>;
  readonly pans: RepositorioDoPan;
  readonly nutricao: LeitorDeNutricao;
  readonly rebanho: LeitorDoRebanhoAtual;
  readonly padroes: LeitorDePadroesVigentes;
};

function ligarCasosDeUsoDoPan({ relogio, pan }: Pick<AdaptadoresDaCentral, 'relogio' | 'pan'>) {
  const { fuso, pans, nutricao, rebanho, padroes } = pan;
  const publicarPan = criarPublicarPan({ pans, nutricao, padroes, relogio });
  return {
    anoDoProximoPan: criarAnoDoProximoPan({ relogio, fuso }),
    calendarioDoPan: (ano: number) => calendarioDasEpocas({ ano, ...pan.inicioDasEpocas }),
    lerSuplementosDaFazenda: nutricao.lerSuplementos,
    lerCabecasPorCategoria: rebanho.lerCabecasPorCategoria,
    criarRascunhoDoPan: criarCriarRascunhoDoPan({ pans, rebanho }),
    preencherComUsoAtual: criarPreencherComUsoAtual({ pans, rebanho, nutricao, preencherComUsoAtualLigado: true }),
    editarCelulaDoPan: criarEditarCelulaDoPan({ pans, nutricao }),
    editarCabecasPlanejadas: criarEditarCabecasPlanejadas({ pans }),
    resumoDoPan: criarResumoDoPan({ pans, nutricao }),
    previaDoUsoAtual: criarPreviaDoUsoAtual({ rebanho, nutricao }),
    publicarPan: (pedido: PedidoDoPan) => publicarPan({ ...pedido, fusoDaFazenda: fuso }),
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
    ...ligarCasosDeUsoDoPan(adaptadores),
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
    pan: criarPanDaFazendaExemploEmMemoria(),
  });
}

export type CasosDeUso = ReturnType<typeof ligarCasosDeUso>;
