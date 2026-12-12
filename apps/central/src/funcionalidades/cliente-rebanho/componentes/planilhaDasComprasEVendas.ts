import type { OperacaoDeAnimaisDaTelaDeRebanho } from '@central/aplicacao';
import type { AbaDaPlanilha } from '../../comum/exportacao/planilha.ts';

export const NOME_DA_PLANILHA_DAS_COMPRAS_E_VENDAS = 'compras-e-vendas.xlsx';

const SEM_PESAGEM = 'sem pesagem';
const SEM_BASE = 'sem base';

export function ordenarOperacoes(
  operacoes: readonly OperacaoDeAnimaisDaTelaDeRebanho[],
  meses: readonly string[],
): readonly OperacaoDeAnimaisDaTelaDeRebanho[] {
  return [...operacoes].sort((a, b) => meses.indexOf(b.mes) - meses.indexOf(a.mes) || b.data.localeCompare(a.data));
}

export function situacaoDaOperacao(operacao: OperacaoDeAnimaisDaTelaDeRebanho): string {
  return operacao.aprovada === 'sim' ? 'Aprovada' : 'Aguardando aprovação';
}

export function abasDaPlanilhaDasComprasEVendas(
  operacoes: readonly OperacaoDeAnimaisDaTelaDeRebanho[],
  meses: readonly string[],
): ReadonlyArray<AbaDaPlanilha> {
  return [
    {
      nome: 'Compras e vendas',
      colunas: [
        { titulo: 'Data', largura: 12 },
        { titulo: 'Tipo', largura: 10 },
        { titulo: 'Lote', largura: 18 },
        { titulo: 'Cab', largura: 8 },
        { titulo: 'Peso médio (kg)', largura: 16 },
        { titulo: 'R$/@', largura: 12 },
        { titulo: 'R$/cab', largura: 12 },
        { titulo: 'Frete (R$)', largura: 12 },
        { titulo: 'Comissão (R$)', largura: 14 },
        { titulo: 'Documento', largura: 20 },
        { titulo: 'Situação', largura: 22 },
      ],
      linhas: ordenarOperacoes(operacoes, meses).map((operacao) => [
        operacao.data,
        operacao.tipo,
        operacao.lote,
        operacao.cabecas,
        operacao.pesoMedioKg ?? SEM_PESAGEM,
        operacao.precoArroba ?? SEM_BASE,
        operacao.precoPorAnimal ?? SEM_BASE,
        operacao.frete,
        operacao.comissao,
        operacao.documento,
        situacaoDaOperacao(operacao),
      ]),
    },
  ];
}
