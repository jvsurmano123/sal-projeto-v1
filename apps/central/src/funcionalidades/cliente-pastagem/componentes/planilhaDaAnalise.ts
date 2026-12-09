import type { DadosDaAnaliseDaTelaDePastagem, PastoDaTelaDePastagem } from '@central/aplicacao';
import type { AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';

const CONDICAO: Readonly<Record<PastoDaTelaDePastagem['condicao'], string>> = {
  boa: 'Boa',
  media: 'Média',
  ruim: 'Ruim',
};

const CERCA: Readonly<Record<PastoDaTelaDePastagem['condicaoDaCerca'], string>> = {
  boa: 'Boa',
  regular: 'Regular',
  ruim: 'Ruim',
};

export function abasDaPlanilhaDaAnalise(analise: DadosDaAnaliseDaTelaDePastagem): ReadonlyArray<AbaDaPlanilha> {
  const resumo: AbaDaPlanilha = {
    nome: 'Resumo',
    colunas: [
      { titulo: 'Indicador', largura: 30 },
      { titulo: 'Valor', largura: 46 },
    ],
    linhas: [
      ['Pastos', analise.pastos.length],
      ['Área total (ha)', analise.pastos.reduce((soma, pasto) => soma + pasto.areaHa, 0)],
      ['Faixa boa de eficiência (%)', analise.faixasDaEficiencia.boa],
      ['Faixa média de eficiência (%)', analise.faixasDaEficiencia.media],
    ],
  };
  const pastos: AbaDaPlanilha = {
    nome: 'Pastos',
    colunas: [
      { titulo: 'Pasto', largura: 22 },
      { titulo: 'Retiro', largura: 20 },
      { titulo: 'Área (ha)', largura: 12 },
      { titulo: 'Área efetiva (ha)', largura: 16 },
      { titulo: 'Capim', largura: 20 },
      { titulo: 'Crescimento', largura: 18 },
      { titulo: 'Lote', largura: 18 },
      { titulo: 'Cabeças', largura: 10 },
      { titulo: 'UA/ha', largura: 10 },
      { titulo: 'Suporte UA/ha', largura: 14 },
      { titulo: 'Condição', largura: 12 },
      { titulo: 'Infestação (%)', largura: 14 },
      { titulo: 'Invasoras', largura: 18 },
      { titulo: 'Água', largura: 14 },
      { titulo: 'Cerca', largura: 12 },
      { titulo: 'Condição da cerca', largura: 16 },
    ],
    linhas: analise.pastos.map((pasto) => [
      pasto.nome,
      pasto.retiro,
      pasto.areaHa,
      pasto.areaEfetivaHa,
      pasto.capim,
      pasto.perfilDeCrescimento,
      pasto.lote,
      pasto.cabecas,
      pasto.lotacaoUaHa,
      pasto.suporteUaHa,
      CONDICAO[pasto.condicao],
      pasto.nivelDeInfestacao,
      pasto.perfilDeInvasoras,
      pasto.aguada,
      pasto.cerca,
      CERCA[pasto.condicaoDaCerca],
    ]),
  };
  return [resumo, pastos];
}

export const NOME_DA_PLANILHA_DA_ANALISE = 'analise-de-pastagens.xlsx';
