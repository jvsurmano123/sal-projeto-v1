import type { InsumoDoSaldoDaTelaDeEstoque } from '@central/aplicacao';
import { TabelaDeLeitura, inteiroPtBr, type ColunaDeLeitura } from '../../cliente/index.ts';
import { reais } from './formatacao.ts';
import { SeloDoInsumo } from './situacaoDoInsumo.tsx';

const TIPO = { insumo: 'Insumo', suplemento: 'Produto pronto' } as const;

function colunas(podeVerReais: 'sim' | 'nao'): ColunaDeLeitura<InsumoDoSaldoDaTelaDeEstoque>[] {
  const base: ColunaDeLeitura<InsumoDoSaldoDaTelaDeEstoque>[] = [
    { id: 'nome', titulo: 'Insumo', tipo: 'texto', celula: (insumo) => insumo.nome },
    { id: 'tipo', titulo: 'Tipo', tipo: 'texto', celula: (insumo) => TIPO[insumo.tipo] },
    {
      id: 'saldo',
      titulo: 'Saldo',
      tipo: 'numero',
      celula: (insumo) => `${inteiroPtBr(insumo.saldo)} ${insumo.unidade}`,
    },
    {
      id: 'minimo',
      titulo: 'Mínimo',
      tipo: 'numero',
      celula: (insumo) => `${inteiroPtBr(insumo.minimo)} ${insumo.unidade}`,
    },
    {
      id: 'dura',
      titulo: 'Dura',
      tipo: 'numero',
      celula: (insumo) =>
        insumo.duraDias === null ? (
          <span className="text-muted-foreground">sem consumo</span>
        ) : (
          `${String(insumo.duraDias)} dias`
        ),
    },
  ];
  const custo: ColunaDeLeitura<InsumoDoSaldoDaTelaDeEstoque>[] =
    podeVerReais === 'sim'
      ? [
          {
            id: 'custo',
            titulo: 'Custo médio',
            tipo: 'numero',
            celula: (insumo) => `${reais(insumo.custoMedio)} / ${insumo.custoPor}`,
          },
        ]
      : [];
  const situacao: ColunaDeLeitura<InsumoDoSaldoDaTelaDeEstoque> = {
    id: 'situacao',
    titulo: 'Situação',
    tipo: 'texto',
    celula: (insumo) => <SeloDoInsumo insumo={insumo} />,
  };
  return [...base, ...custo, situacao];
}

export function TabelaDeSaldos(props: {
  readonly insumos: readonly InsumoDoSaldoDaTelaDeEstoque[];
  readonly podeVerReais: 'sim' | 'nao';
}) {
  return (
    <TabelaDeLeitura
      rotulo="Saldos de estoque"
      colunas={colunas(props.podeVerReais)}
      linhas={props.insumos}
      chaveDaLinha={(insumo) => insumo.id}
      vazio="Nenhum insumo cadastrado. Cadastre o primeiro insumo para acompanhar o saldo."
    />
  );
}
