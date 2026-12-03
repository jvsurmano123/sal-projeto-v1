import {
  criarAbrirFazendaDaCarteira,
  criarLerFazendasDaPessoa,
  criarLerUsuarioNaFazenda,
  criarConfirmarConfiguracaoDoSegundoFator,
  criarConsultarCarteira,
  criarConfirmarSegundoFator,
  criarEntrarNaCentral,
  criarUsarCodigoDeReserva,
  criarVerificarAcessoACentral,
  type Autenticador,
  type CanalDaEntrega,
  type GeradorDeId,
  type ConfiancaNoAparelho,
  type LeitorDaCarteira,
  type LeitorDasFazendasDaPessoa,
  type LeitorDePadroes,
  type LeitorDePapeisNaEquipeMaxima,
  type LeitorDoUsuarioParaAutorizar,
  type LeitorDePastagem,
  type LeitorDeRebanho,
  type LeitorDeNutricao,
  type LeitorDeVinculosNaFazenda,
  type Relogio,
  type RepositorioDasForrageiras,
  type RepositorioDeAjustesDaFazenda,
  type RepositorioDoPadraoDeManejo,
  type SegundoFator,
} from '@central/aplicacao';
import {
  criarImportacaoDaFazendaExemploEmMemoria,
  criarLotacaoDaFazendaExemploEmMemoria,
  criarPanDaFazendaExemploEmMemoria,
  type PanDaFazendaExemploEmMemoria,
  criarPastosDaFazendaExemploEmMemoria,
  criarPlanejamentoDaFazendaExemploEmMemoria,
  criarVinculosDeConsultorResponsavelEmMemoria,
} from '@central/aplicacao/testes';
import { criarConfiancaNoAparelho } from '../plataforma/confiancaNoAparelho';
import { criarLeitorDoUsuarioPelaCarteira } from '../plataforma/memoria/leitorDoUsuarioPelaCarteira.ts';
import { criarPadroesDaFazendaExemplo } from '../plataforma/memoria/padroesDaFazendaExemplo.ts';
import { exemplosDaCentral } from '../plataforma/memoria/exemplos/index.ts';
import { relogioDoAparelho } from '../plataforma/relogio';
import { criarAutenticadorSupabase } from '../plataforma/supabase/autenticadorSupabase';
import { criarClienteSupabase, type ClienteSupabase } from '../plataforma/supabase/clienteSupabase';
import { criarLeitoresDoNucleoSupabase } from '../plataforma/supabase/leitoresDoNucleoSupabase';
import { geradorDeIdDoAparelho } from '../plataforma/ids.ts';
import { resumirComFazendaExemplo } from '../plataforma/memoria/resumoDaFazendaExemplo.ts';
import { criarCanalDaEntregaSupabase } from '../plataforma/supabase/canalDaEntregaSupabase.ts';
import { criarAdaptadoresDaGestaoSupabase } from '../plataforma/supabase/gestaoSupabase.ts';
import { criarLeitorDaCarteiraSupabase } from '../plataforma/supabase/leitorDaCarteiraSupabase.ts';
import { criarLeitorDaRegiaoSupabase } from '../plataforma/supabase/leitorDaRegiaoSupabase.ts';
import { criarLeitorDasFazendasDaPessoaSupabase } from '../plataforma/supabase/leitorDasFazendasDaPessoaSupabase.ts';
import { criarLeitorDePapeisSupabase } from '../plataforma/supabase/leitorDePapeisSupabase';
import { criarSegundoFatorSupabase } from '../plataforma/supabase/segundoFatorSupabase';
import type { ExemplosDaGestao } from '../funcionalidades/gestao-regional/portas.ts';
import type { Ambiente } from './ambiente';
import { ligarCasosDeUsoDoPlanejamento, type AdaptadoresDoPlanejamento } from './composicaoDoPlanejamento.ts';
import { ligarCasosDeUsoDaGestao, type AdaptadoresDaGestao } from './composicaoDaGestao.ts';
import { flags, type EstadoDaFlag } from './flags';
import {
  ligarCasosDeUsoDaImportacao,
  ligarCasosDeUsoDaLotacao,
  ligarCasosDeUsoDoPan,
  ligarCasosDeUsoDosPadroes,
  ligarCasosDeUsoDosPastos,
  type AdaptadoresDaImportacao,
  type AdaptadoresDaLotacao,
  type AdaptadoresDaPastagem,
  type AdaptadoresDoPan,
} from './composicaoDoNucleo.ts';

export type AdaptadoresDaCentral = {
  readonly autenticador: Autenticador;
  readonly papeis: LeitorDePapeisNaEquipeMaxima;
  readonly segundoFator: SegundoFator;
  readonly confianca: ConfiancaNoAparelho;
  readonly relogio: Relogio;
  readonly carteira: LeitorDaCarteira;
  readonly fazendasDaPessoa: LeitorDasFazendasDaPessoa;
  readonly vinculos: LeitorDeVinculosNaFazenda;
  readonly usuarios: LeitorDoUsuarioParaAutorizar;
  readonly padroes: RepositorioDoPadraoDeManejo;
  readonly ajustes: RepositorioDeAjustesDaFazenda;
  readonly forrageiras: RepositorioDasForrageiras;
  readonly lotacao: AdaptadoresDaLotacao;
  readonly pastagem: AdaptadoresDaPastagem;
  readonly pan: AdaptadoresDoPan;
  readonly importacao: AdaptadoresDaImportacao;
  readonly planejamento: AdaptadoresDoPlanejamento;
  readonly entregas: CanalDaEntrega;
  readonly ids: GeradorDeId;
  readonly gestao: AdaptadoresDaGestao;
  readonly regiao?: LeitoresDaRegiao;
};

export type LeitoresDaRegiao = Partial<Pick<ExemplosDaGestao, 'lerEquipe' | 'lerCarteiraDaRegiao'>>;

export function ligarCasosDeUso(adaptadores: AdaptadoresDaCentral) {
  const { autenticador, papeis, segundoFator, carteira, vinculos, entregas, ids } = adaptadores;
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
    lerFazendasDaPessoa: criarLerFazendasDaPessoa(adaptadores),
    lerUsuarioNaFazenda: criarLerUsuarioNaFazenda({ autenticador, vinculos }),
    ...ligarCasosDeUsoDaGestao(adaptadores),
    exemplos: { ...exemplosDaCentral, gestao: { ...exemplosDaCentral.gestao, ...adaptadores.regiao } },
    ...ligarCasosDeUsoDosPadroes(adaptadores),
    ...ligarCasosDeUsoDaLotacao(adaptadores),
    ...ligarCasosDeUsoDosPastos(adaptadores),
    ...ligarCasosDeUsoDoPan(adaptadores),
    ...ligarCasosDeUsoDaImportacao(adaptadores),
    ...ligarCasosDeUsoDoPlanejamento(adaptadores.relogio, adaptadores.planejamento),
    resumirParaEntrega: entregas.resumir,
    verPreviaDaEntrega: entregas.verPrevia,
    entregarDocumento: entregas.entregar,
    baixarEntrega: entregas.baixar,
    novaChaveDeEntrega: ids.gerar,
  };
}

function fazendaExemploEmMemoria() {
  const planejamento = criarPlanejamentoDaFazendaExemploEmMemoria();
  return {
    lotacao: { ...criarLotacaoDaFazendaExemploEmMemoria(), padroes: planejamento.padroes },
    planejamento,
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

function trocarPorLeitoresReais(
  exemplo: ReturnType<typeof fazendaExemploEmMemoria>,
  pan: PanDaFazendaExemploEmMemoria,
  reais: Partial<PortasDeLeituraDoNucleo>,
) {
  const { pastagem, padroes, rebanho, nutricao } = reais;
  return {
    lotacao: {
      ...exemplo.lotacao,
      pastagem: pastagem ?? exemplo.lotacao.pastagem,
      padroes: padroes ?? exemplo.lotacao.padroes,
      rebanho: rebanho ?? exemplo.lotacao.rebanho,
    },
    planejamento: {
      ...exemplo.planejamento,
      pastagem: pastagem ?? exemplo.planejamento.pastagem,
      padroes: padroes ?? exemplo.planejamento.padroes,
      rebanho: rebanho ?? exemplo.planejamento.rebanho,
    },
    pan: { ...pan, nutricao: nutricao ?? pan.nutricao },
  };
}

export function comporCasosDeUso(ambiente: Ambiente, armazenamento: Storage, nucleo: EstadoDaFlag = flags.nucleo) {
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
    fazendasDaPessoa: criarLeitorDasFazendasDaPessoaSupabase(cliente),
    vinculos: criarVinculosDeConsultorResponsavelEmMemoria(),
    ...trocarPorLeitoresReais(
      fazendaExemploEmMemoria(),
      criarPanDaFazendaExemploEmMemoria(),
      leitoresReaisDoNucleo(nucleo, cliente),
    ),
    pastagem: criarPastosDaFazendaExemploEmMemoria(),
    ...ligarPadroesEmMemoria(papeis, carteira),
    importacao: criarImportacaoDaFazendaExemploEmMemoria(),
    entregas: { ...criarCanalDaEntregaSupabase(cliente), resumir: resumirComFazendaExemplo },
    ids: geradorDeIdDoAparelho,
    gestao: criarAdaptadoresDaGestaoSupabase(cliente),
    regiao: escolherLeitoresDaRegiao(nucleo, () => criarLeitorDaRegiaoSupabase(cliente, relogioDoAparelho)),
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

export function escolherLeitoresDaRegiao(
  nucleo: EstadoDaFlag,
  criarReais: () => Required<LeitoresDaRegiao>,
): LeitoresDaRegiao {
  if (nucleo === 'desligada') return {};
  const { lerEquipe, lerCarteiraDaRegiao } = criarReais();
  return { lerEquipe, lerCarteiraDaRegiao };
}

export function leitoresReaisDoNucleo(
  nucleo: EstadoDaFlag,
  cliente: ClienteSupabase,
): Partial<PortasDeLeituraDoNucleo> {
  return escolherLeitoresDoNucleo(nucleo, () => criarLeitoresDoNucleoSupabase(cliente));
}
