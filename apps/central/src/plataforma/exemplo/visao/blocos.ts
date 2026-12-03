import type { BlocoDaTelaDeVisao, NumeroDoBlocoDaTelaDeVisao } from '@central/aplicacao';

function numero(
  base: Pick<NumeroDoBlocoDaTelaDeVisao, 'id' | 'rotulo' | 'valor'> & Partial<NumeroDoBlocoDaTelaDeVisao>,
): NumeroDoBlocoDaTelaDeVisao {
  return {
    unidade: null,
    detalhe: null,
    tom: 'neutro',
    abreDetalhe: 'nao',
    destaque: 'nao',
    emReais: 'nao',
    semReais: null,
    ...base,
  };
}

export const BLOCOS_DO_PBC: readonly BlocoDaTelaDeVisao[] = [
  {
    id: 'area-e-pastagem',
    titulo: '1 · Área e pastagem',
    abrirRotulo: 'Abrir Pastagem →',
    abrirDestino: 'mapa',
    numeros: [
      numero({
        id: 'lotacao',
        rotulo: 'Lotação',
        valor: '≈ 1,24',
        unidade: 'UA/ha',
        detalhe: 'Estimado · 3 de 11 lotes sem pesagem',
        tom: 'estimado',
        abreDetalhe: 'sim',
      }),
      numero({
        id: 'eficiencia',
        rotulo: 'Eficiência de área',
        valor: '87',
        unidade: '% efetiva',
        detalhe: '✓ Boa · 2.734 de 3.142 ha',
        tom: 'ok',
      }),
      numero({
        id: 'chuva',
        rotulo: 'Chuva no período',
        valor: '412',
        unidade: 'mm',
        detalhe: 'média histórica 468 mm (−12%)',
      }),
    ],
    grafico: {
      tipo: 'faixa',
      titulo: 'Lotação × suporte por pasto · 17 pastos',
      segmentos: [
        { rotulo: 'na meta', quantidade: 11, marca: '✓', tom: 'ok' },
        { rotulo: 'sobrando pasto', quantidade: 3, marca: '■', tom: 'informativo' },
        { rotulo: 'lotados demais', quantidade: 2, marca: '✕', tom: 'danger' },
        { rotulo: 'vedado', quantidade: 1, marca: '', tom: 'vedado' },
      ],
      rodape: 'Capim predominante: Marandu 64% · invasoras nível médio 1,8 de 5',
    },
    lista: null,
  },
  {
    id: 'rebanho-e-zootecnia',
    titulo: '2 · Rebanho e zootecnia',
    abrirRotulo: 'Abrir Rebanho →',
    abrirDestino: 'lotes',
    numeros: [
      numero({ id: 'rebanho', rotulo: 'Rebanho', valor: '4.210', unidade: 'cab', detalhe: '≈ 3.390 UA · 11 lotes' }),
      numero({
        id: 'gmd',
        rotulo: 'GMD de período',
        valor: '0,58',
        unidade: 'kg/dia',
        detalhe: '✓ Na meta · alvo 0,55',
        tom: 'ok',
        destaque: 'sim',
      }),
      numero({
        id: 'mortalidade',
        rotulo: 'Mortalidade 12 m',
        valor: '1,9',
        unidade: '%',
        detalhe: '⚠ Atenção · meta ≤ 1,5%',
        tom: 'warning',
        destaque: 'sim',
      }),
    ],
    grafico: {
      tipo: 'barras',
      titulo: 'Cabeças por categoria · natalidade 78%',
      barras: [
        { rotulo: 'Vaca', valor: 1640 },
        { rotulo: 'Bezerro ao pé', valor: 1090 },
        { rotulo: 'Garrote', valor: 824 },
        { rotulo: 'Novilha', valor: 466 },
        { rotulo: 'Boi magro · Touro', valor: 190 },
      ],
    },
    lista: null,
  },
  {
    id: 'nutricao-e-insumos',
    titulo: '3 · Nutrição e insumos',
    abrirRotulo: 'Abrir Nutrição →',
    abrirDestino: 'pan',
    numeros: [
      numero({
        id: 'consumo',
        rotulo: 'Consumo × PAN',
        valor: '182',
        unidade: 'g/cab/dia',
        detalhe: '⚠ −9% vs alvo 200',
        tom: 'warning',
        destaque: 'sim',
      }),
      numero({
        id: 'custo',
        rotulo: 'Custo real',
        valor: '0,54',
        unidade: 'R$/cab/dia',
        detalhe: 'planejado 0,58 · R$ 204 mil no período',
        emReais: 'sim',
        semReais: {
          id: 'suplemento-distribuido',
          rotulo: 'Suplemento distribuído',
          valor: '34,2',
          unidade: 't no período',
          detalhe: 'custo em R$: só dono e gerente',
          tom: 'neutro',
          abreDetalhe: 'nao',
          destaque: 'nao',
          emReais: 'nao',
        },
      }),
      numero({
        id: 'demanda',
        rotulo: 'Demanda da semana',
        valor: '5.360',
        unidade: 'kg',
        detalhe: '179 sacos · ~4 viagens',
      }),
    ],
    grafico: null,
    lista: {
      titulo: 'Estoque e próximas compras',
      linhas: [
        { rotulo: 'Núcleo Máxima Recria 40', valor: '18 dias · comprar até 05/12', tom: 'neutro', destino: null },
        { rotulo: 'Ureia pecuária', valor: '41 dias', tom: 'neutro', destino: null },
        {
          rotulo: 'Distribuição por retiro (kg)',
          valor: 'Sede 2.140 · Barreiro 1.870 · Mata 1.350 →',
          tom: 'ok',
          destino: 'distribuicoes',
        },
      ],
    },
  },
  {
    id: 'producao-e-metas',
    titulo: '4 · Produção e metas',
    abrirRotulo: 'Abrir Planos →',
    abrirDestino: 'plano-tatico',
    numeros: [
      numero({
        id: 'abates',
        rotulo: 'Abates × plano tático',
        valor: '412',
        unidade: 'de 430 cab',
        detalhe: '✓ Na meta · 96%',
        tom: 'ok',
        destaque: 'sim',
      }),
      numero({
        id: 'arrobas',
        rotulo: 'Arrobas vendidas',
        valor: '8.240',
        unidade: '@',
        detalhe: 'rendimento 53,8%',
        emReais: 'nao',
      }),
      numero({ id: 'acoes', rotulo: 'Ações abertas', valor: '6', unidade: '2 vencidas', detalhe: 'Ver ações →' }),
    ],
    grafico: null,
    lista: {
      titulo: 'Metas do ano · núcleo Máxima',
      linhas: [
        { rotulo: 'Natalidade ≥ 80%', valor: '⚠ 78% · Atenção', tom: 'warning', destino: null },
        { rotulo: 'Desmama ≥ 75%', valor: '✓ 76% · Na meta', tom: 'ok', destino: null },
        { rotulo: 'Consumo real × alvo ±10%', valor: '✕ Retiro Mata −24% · Crítico', tom: 'danger', destino: null },
      ],
    },
  },
];
