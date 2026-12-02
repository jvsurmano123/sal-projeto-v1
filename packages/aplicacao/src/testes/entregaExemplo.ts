import { diaDeTeste, instanteDeTeste } from '@central/dominio/testes';
import type {
  FazendaDaEntrega,
  LotacaoNaEntrega,
  PanNaEntrega,
  PlanejamentoNaEntrega,
  PublicacaoDaVersao,
  VersaoParaEntrega,
} from '../documento-versionado/entrega.ts';
import { FAZENDA_EXEMPLO } from './fazendaExemplo.ts';

export const FAZENDA_DA_ENTREGA: FazendaDaEntrega = {
  nome: 'Fazenda Boa Vista',
  cliente: 'Agropecuária Santa Luzia',
  municipio: 'Nova Xavantina',
  uf: 'MT',
  fuso: FAZENDA_EXEMPLO.fuso,
};

export const PUBLICACAO_DE_EXEMPLO: PublicacaoDaVersao = {
  vigenteDesde: diaDeTeste('2026-12-01'),
  publicadaEm: instanteDeTeste('2026-12-01T17:10:00Z'),
  publicadaPor: 'Renata Alves',
};

export const LOTACAO_DE_EXEMPLO: LotacaoNaEntrega = {
  tipo: 'carga_suporte',
  epoca: 'aguas',
  diaDeReferencia: diaDeTeste('2026-12-01'),
  fazenda: {
    areaEfetivaHa: 2096,
    cabecas: 4210,
    origemDoPeso: 'estimado',
    cargaKgPvHa: 747.18,
    suporteKgPvHa: 801.4,
    relacaoCargaSuporte: 0.9323,
    faixa: 'dentro_do_suporte',
  },
  pastos: [
    {
      nome: 'Mata 2',
      retiro: 'Sede',
      situacao: 'ocupado',
      areaEfetivaHa: 96,
      cabecas: 300,
      pesoMedioKg: 372.5,
      origemDoPeso: 'pesagem',
      cargaKgPvHa: 1164.06,
      suporteKgPvHa: 933.33,
      relacaoCargaSuporte: 1.2472,
      faixa: 'acima_do_suporte',
      recomendacao: 'Tirar 60 garrotes para o Veredão até 15/12.',
    },
    {
      nome: 'Bebedouro 2',
      retiro: 'Barreiro',
      situacao: 'ocupado',
      areaEfetivaHa: 140,
      cabecas: 210,
      pesoMedioKg: 420,
      origemDoPeso: 'estimado',
      cargaKgPvHa: 630,
      suporteKgPvHa: 600,
      relacaoCargaSuporte: 1.05,
      faixa: 'atencao',
      recomendacao: null,
    },
    {
      nome: 'Veredão',
      retiro: 'Barreiro',
      situacao: 'vazio',
      areaEfetivaHa: 190,
      cabecas: null,
      pesoMedioKg: null,
      origemDoPeso: null,
      cargaKgPvHa: null,
      suporteKgPvHa: 600,
      relacaoCargaSuporte: null,
      faixa: null,
      recomendacao: null,
    },
    {
      nome: 'Reserva',
      retiro: 'Barreiro',
      situacao: 'vedado',
      areaEfetivaHa: 85,
      cabecas: 0,
      pesoMedioKg: null,
      origemDoPeso: null,
      cargaKgPvHa: null,
      suporteKgPvHa: null,
      relacaoCargaSuporte: null,
      faixa: null,
      recomendacao: 'Vedado para a seca.',
    },
  ],
  recomendacaoGeral: 'A fazenda está dentro do suporte nas águas. Aliviar a Mata 2 até 15/12.',
};

export const PLANEJAMENTO_DE_EXEMPLO: PlanejamentoNaEntrega = {
  tipo: 'planejamento_alimentar',
  ano: 2027,
  epocas: [
    {
      epoca: 'aguas',
      ofertaKgMs: 6_296_400,
      demandaKgMs: 6_166_000,
      saldoKgMs: 130_400,
      origemDoPeso: 'estimado',
      silagem: null,
    },
    {
      epoca: 'seca',
      ofertaKgMs: 6_039_000,
      demandaKgMs: 8_708_000,
      saldoKgMs: -2_669_000,
      origemDoPeso: 'estimado',
      silagem: { deficitKgMs: 2_669_000, toneladas: 8088, hectares: 202.2 },
    },
  ],
  lotes: [
    { nome: 'B-01 · Bois', curva: 'Boi', pesoDeSaidaKg: 551 },
    { nome: 'V-02 · Vacas com cria', curva: null, pesoDeSaidaKg: null },
  ],
  recomendacao: 'Vender os bois B-01 em março e plantar 120 ha de milho para silagem.',
};

export const PAN_DE_EXEMPLO: PanNaEntrega = {
  tipo: 'pan',
  ano: 2027,
  categorias: [
    {
      nome: 'Garrote',
      meses: [
        { mes: 1, cabecas: 250, celula: { tipo: 'suplemento', suplemento: 'Mineral M', gramasPorCabecaDia: 100 } },
        { mes: 2, cabecas: 250, celula: { tipo: 'suplemento', suplemento: 'Mineral M', gramasPorCabecaDia: 100 } },
        { mes: 6, cabecas: 250, celula: { tipo: 'suplemento', suplemento: 'Proteinado P', gramasPorCabecaDia: 1000 } },
      ],
    },
    { nome: 'Bezerro ao pé', meses: [{ mes: 1, cabecas: 150, celula: { tipo: 'sem_suplementacao' } }] },
  ],
  suplementos: [
    { nome: 'Mineral M', pesoDoSacoKg: 25, custoPorKg: 2.8, quilos: 9031, sacos: 366, custo: 25286.8 },
    { nome: 'Proteinado P', pesoDoSacoKg: null, custoPorKg: null, quilos: 53500, sacos: null, custo: null },
  ],
  custoDoAno: null,
  custoPorCabecaNoAno: null,
};

export const VERSAO_DA_LOTACAO_PUBLICADA: VersaoParaEntrega = {
  id: '0190f3a2-7c4e-7a10-9b1d-00000000d001',
  numero: 2,
  fazenda: FAZENDA_DA_ENTREGA,
  publicacao: PUBLICACAO_DE_EXEMPLO,
  conteudo: LOTACAO_DE_EXEMPLO,
};
