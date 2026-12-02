import {
  criarAbrirFazendaDaCarteira,
  criarAjustarParametrosDoPasto,
  criarConcluirRevisaoDaImportacao,
  criarConsultarRevisaoDaImportacao,
  criarCorrigirCategoriaDoLote,
  criarLerUsuarioNaFazenda,
  criarConfirmarConfiguracaoDoSegundoFator,
  criarConsultarCarteira,
  criarConfirmarSegundoFator,
  criarEntrarNaCentral,
  criarUsarCodigoDeReserva,
  criarVerificarAcessoACentral,
  type Autenticador,
  type ConfiancaNoAparelho,
  type LeitorDaCarteira,
  type LeitorDaRevisaoDaImportacao,
  type RegistroDaConclusaoDaRevisao,
  type LeitorDePapeisNaEquipeMaxima,
  type LeitorDeVinculosNaFazenda,
  type LeitorDoPadraoDoPasto,
  type Relogio,
  type RepositorioDeCadastroDoNucleo,
  type SegundoFator,
} from '@central/aplicacao';
import {
  criarImportacaoDaFazendaExemploEmMemoria,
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
  readonly importacao: AdaptadoresDaImportacao;
};

export type AdaptadoresDaImportacao = {
  readonly revisao: LeitorDaRevisaoDaImportacao;
  readonly conclusao: RegistroDaConclusaoDaRevisao;
  readonly cadastro: RepositorioDeCadastroDoNucleo;
  readonly padroes: LeitorDoPadraoDoPasto;
};

function ligarCasosDeUsoDaImportacao({ relogio, importacao }: Pick<AdaptadoresDaCentral, 'relogio' | 'importacao'>) {
  const { revisao, conclusao, cadastro, padroes } = importacao;
  return {
    consultarRevisaoDaImportacao: criarConsultarRevisaoDaImportacao({ revisao }),
    concluirRevisaoDaImportacao: criarConcluirRevisaoDaImportacao({ conclusao, relogio }),
    corrigirCategoriaDoLote: criarCorrigirCategoriaDoLote({ cadastro, relogio }),
    ajustarParametrosDoPasto: criarAjustarParametrosDoPasto({ cadastro, padroes, relogio }),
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
    ...ligarCasosDeUsoDaImportacao(adaptadores),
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
    importacao: criarImportacaoDaFazendaExemploEmMemoria(),
  });
}

export type CasosDeUso = ReturnType<typeof ligarCasosDeUso>;
