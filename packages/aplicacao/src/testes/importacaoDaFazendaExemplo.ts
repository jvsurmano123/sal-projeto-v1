import {
  fusoDeTeste,
  instanteDeTeste,
  parametrosDaForrageiraDeTeste,
  parametrosDeManejoDeTeste,
} from '@central/dominio/testes';
import type {
  LeitorDaRevisaoDaImportacao,
  RegistroDaConclusaoDaRevisao,
  LoteDaImportacao,
  PastoDaImportacao,
} from '../migracao/portas.ts';
import type { LeitorDoPadraoDoPasto, RepositorioDeCadastroDoNucleo } from '../pastagem/portasDoCadastro.ts';
import {
  criarRevisaoDaImportacaoEmMemoria,
  type DadosDaImportacaoEmMemoria,
  type ForrageiraDoCatalogoEmMemoria,
  type RevisaoDaImportacaoEmMemoria,
} from './revisaoDaImportacaoEmMemoria.ts';

export const REVISADO_PELA_RENATA_EM = instanteDeTeste('2026-12-01T10:00:00-04:00');

export const FORRAGEIRAS_DO_CATALOGO_DE_EXEMPLO: ReadonlyArray<ForrageiraDoCatalogoEmMemoria> = [
  {
    id: 'decumbens',
    nome: 'Decumbens',
    nomeCientifico: 'B. decumbens',
    parametros: parametrosDaForrageiraDeTeste({
      producaoPotencial: 10000,
      diferimento: 5000,
      densidadeEmKgMsPorCm: 100,
      diasDeSafra: 150,
      alturas: { entradaEmCm: 30, saidaEmCm: 15 },
    }),
  },
  {
    id: 'marandu',
    nome: 'Marandu',
    nomeCientifico: 'B. brizantha',
    parametros: parametrosDaForrageiraDeTeste({
      producaoPotencial: 12000,
      diferimento: 5000,
      densidadeEmKgMsPorCm: 90,
      diasDeSafra: 150,
      alturas: { entradaEmCm: 35, saidaEmCm: 20 },
    }),
  },
  {
    id: 'mombaca',
    nome: 'Mombaça',
    nomeCientifico: 'M. maximus',
    parametros: parametrosDaForrageiraDeTeste({
      producaoPotencial: 18000,
      diferimento: 9000,
      densidadeEmKgMsPorCm: 60,
      diasDeSafra: 150,
      alturas: { entradaEmCm: 90, saidaEmCm: 45 },
    }),
  },
];

function loteNoAppAtual(
  loteId: string,
  motivo: LoteDaImportacao['motivo'],
  noAppAtual: LoteDaImportacao['noAppAtual'],
): LoteDaImportacao {
  return { loteId, motivo, noAppAtual, revisao: undefined };
}

export const LOTES_IMPORTADOS_DE_EXEMPLO: ReadonlyArray<LoteDaImportacao> = [
  {
    ...loteNoAppAtual('lote-garrote-mata-2', 'categoria', {
      nome: 'Garrote Mata 2',
      cabecas: 320,
      pesoMedioEmKg: 340,
      sexo: 'macho',
      pastoNome: 'Mata 2',
      suplementoNome: 'Proteinado P',
    }),
    revisao: { categoria: 'garrote', revisorNome: 'Renata', revisadaEm: REVISADO_PELA_RENATA_EM },
  },
  loteNoAppAtual('lote-7', 'categoria', {
    nome: 'Lote 7',
    cabecas: 210,
    pesoMedioEmKg: undefined,
    sexo: 'femea',
    pastoNome: 'Bebedouro 2',
    suplementoNome: undefined,
  }),
  loteNoAppAtual('lote-recria-barreiro', 'categoria', {
    nome: 'Recria Barreiro',
    cabecas: 96,
    pesoMedioEmKg: 265,
    sexo: undefined,
    pastoNome: 'Barreiro 4',
    suplementoNome: undefined,
  }),
  loteNoAppAtual('lote-vacas-do-acude', 'categoria', {
    nome: 'Vacas do Açude',
    cabecas: 180,
    pesoMedioEmKg: 420,
    sexo: 'femea',
    pastoNome: 'Açude',
    suplementoNome: 'Mineral M',
  }),
  loteNoAppAtual('lote-12', 'sem_local', {
    nome: 'Lote 12',
    cabecas: 45,
    pesoMedioEmKg: 300,
    sexo: 'macho',
    pastoNome: 'Capão Velho',
    suplementoNome: undefined,
  }),
];

function pastoNoAppAtual(
  pastoId: string,
  noAppAtual: PastoDaImportacao['noAppAtual'],
  forrageiraSugeridaId?: string,
): PastoDaImportacao {
  return { pastoId, noAppAtual, forrageiraSugeridaId, revisao: undefined };
}

export const PASTOS_IMPORTADOS_DE_EXEMPLO: ReadonlyArray<PastoDaImportacao> = [
  {
    ...pastoNoAppAtual('pasto-mangueira', {
      nome: 'Mangueira',
      retiroNome: 'Sede',
      areaFormadaEmHa: 122.2,
      fracaoDaAreaEfetiva: 0.9,
      capim: 'braquiarinha',
    }),
    revisao: { forrageiraId: 'decumbens', revisorNome: 'Renata', revisadaEm: REVISADO_PELA_RENATA_EM },
  },
  pastoNoAppAtual('pasto-grota-funda', {
    nome: 'Grota Funda',
    retiroNome: 'Barreiro',
    areaFormadaEmHa: 61.8,
    fracaoDaAreaEfetiva: 0.85,
    capim: undefined,
  }),
  pastoNoAppAtual(
    'pasto-cabeceira',
    {
      nome: 'Cabeceira',
      retiroNome: 'Sede',
      areaFormadaEmHa: 88.4,
      fracaoDaAreaEfetiva: 0.88,
      capim: 'mombaça/tanzânia',
    },
    'mombaca',
  ),
  pastoNoAppAtual('pasto-capim-branco', {
    nome: 'Capim Branco',
    retiroNome: 'Barreiro',
    areaFormadaEmHa: 40,
    fracaoDaAreaEfetiva: undefined,
    capim: 'marandu',
  }),
];

export function dadosDaImportacaoDeExemplo(fazendaId: string): DadosDaImportacaoEmMemoria {
  return {
    fazendaId,
    fusoDaFazenda: fusoDeTeste('America/Cuiaba'),
    totalDeLotes: 31,
    totalDePastos: 28,
    lotes: LOTES_IMPORTADOS_DE_EXEMPLO,
    pastos: PASTOS_IMPORTADOS_DE_EXEMPLO,
    forrageiras: FORRAGEIRAS_DO_CATALOGO_DE_EXEMPLO,
    manejoDaFazenda: parametrosDeManejoDeTeste({
      ofertaDeForragemNasAguas: 0.05,
      ofertaDeForragemNaSeca: 0.05,
      consumoDoPesoVivo: 0.025,
      faixasDeLotacao: { limiteDoVerde: 1, limiteDoAmarelo: 1.1 },
      mesDeInicioDasAguas: 11,
      materiaSecaDaSilagem: 0.33,
      toneladasDeSilagemPorHectare: 40,
    }),
    nomesDosUsuarios: {},
    nomeDeQuemNaoEstaNaLista: 'você',
  };
}

export type ImportacaoDaFazendaExemploEmMemoria = {
  readonly revisao: LeitorDaRevisaoDaImportacao;
  readonly conclusao: RegistroDaConclusaoDaRevisao;
  readonly cadastro: RepositorioDeCadastroDoNucleo;
  readonly padroes: LeitorDoPadraoDoPasto;
};

export function criarImportacaoDaFazendaExemploEmMemoria(): ImportacaoDaFazendaExemploEmMemoria {
  const porFazenda = new Map<string, RevisaoDaImportacaoEmMemoria>();
  const da = (fazendaId: string) => {
    const existente = porFazenda.get(fazendaId);
    if (existente !== undefined) return existente;
    const nova = criarRevisaoDaImportacaoEmMemoria(dadosDaImportacaoDeExemplo(fazendaId));
    porFazenda.set(fazendaId, nova);
    return nova;
  };
  return {
    revisao: { lerRevisaoDaImportacao: (fazendaId) => da(fazendaId).revisao.lerRevisaoDaImportacao(fazendaId) },
    conclusao: { concluirRevisao: (pedido) => da(pedido.fazendaId).conclusao.concluirRevisao(pedido) },
    cadastro: {
      lerPasto: (fazendaId, pastoId) => da(fazendaId).cadastro.lerPasto(fazendaId, pastoId),
      guardarParametrosDoPasto: (parametros) => da(parametros.fazendaId).cadastro.guardarParametrosDoPasto(parametros),
      guardarVedacao: (vedacao) => da(vedacao.fazendaId).cadastro.guardarVedacao(vedacao),
      lerLoteParaRevisar: (fazendaId, loteId) => da(fazendaId).cadastro.lerLoteParaRevisar(fazendaId, loteId),
      guardarCategoriaRevisada: (revisada) => da(revisada.fazendaId).cadastro.guardarCategoriaRevisada(revisada),
    },
    padroes: {
      lerPadraoDoPasto: (fazendaId, forrageiraId) => da(fazendaId).padroes.lerPadraoDoPasto(fazendaId, forrageiraId),
    },
  };
}
