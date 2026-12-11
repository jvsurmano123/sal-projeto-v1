import type { DadosDosSaldosDaTelaDeEstoque } from '@central/aplicacao';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AvisosDaProjecao } from '../../../funcionalidades/cliente-estoque/componentes/AvisosDaProjecao.tsx';
import { ResumoDaProjecao } from '../../../funcionalidades/cliente-estoque/componentes/ResumoDaProjecao.tsx';
import { TabelaDaProjecao } from '../../../funcionalidades/cliente-estoque/componentes/TabelaDaProjecao.tsx';
import { QuadroDasCompras } from '../../../funcionalidades/fazenda-do-dono/componentes/TabelasDoEstoque.tsx';
import { estoqueDaFazenda } from '../fazendaDoDono/estoqueDaFazenda.ts';
import { calcularProjecaoDeInsumos } from './calculoDaProjecaoDeInsumos.ts';
import { inicioDoPeriodo } from './dietaDaProjecaoDeInsumos.ts';
import type { LinhasDaProjecaoDeInsumos } from './linhasDaProjecaoDeInsumos.ts';
import { dadosDaProjecao } from './necessidadesDaProjecao.ts';

const LINHAS: LinhasDaProjecaoDeInsumos = {
  hoje: '2026-03-15',
  reais: 'sim',
  pan: {
    publicado: 'sim',
    itens: [{ categoria_id: 'cat-vaca', mes: 4, g_cab_dia: 100, suplemento_id: 'sup-1' }],
    rebanhoPlanejado: [{ categoria_id: 'cat-vaca', mes: 4, cabecas: 999 }],
    suplementos: [{ suplemento_id: 'sup-1', peso_saco_kg: 30, suplemento: { nome: 'Proteinado da seca' } }],
  },
  rebanhoProjetado: Array.from({ length: 12 }, () => ({ vaca_prenhe: 100 })),
  categorias: [{ id: 'cat-vaca', codigo: 'vaca_prenhe', nome: 'Vaca prenhe' }],
  formulas: {
    formulas: [{ id: 'f1', suplemento_id: 'sup-1' }],
    versoes: [
      { id: 'v1', formula_id: 'f1', numero: 1, vigente_desde: '2026-01-01' },
      { id: 'v2', formula_id: 'f1', numero: 2, vigente_desde: '2026-06-01' },
    ],
    ingredientes: [
      { formula_versao_id: 'v1', insumo_fazenda_id: 'milho', inclusao: 0.6 },
      { formula_versao_id: 'v1', insumo_fazenda_id: 'ureia', inclusao: 0.4 },
      { formula_versao_id: 'v2', insumo_fazenda_id: 'milho', inclusao: 1 },
    ],
  },
  dieta: {
    sistemas: [
      {
        id: 's1',
        nome: 'Confinamento',
        ingredientes: ['Milho moído', 'Silagem'],
        fases: [{ nome: 'Adaptação', dias: 10, kgPorCabecaDia: 10, composicaoPct: { 'Milho moído': 50, Silagem: 50 } }],
        entradas: 20,
        periodo: 'entrada em 01/04/2026',
      },
      { id: 's2', nome: 'Recria', ingredientes: [], fases: [], entradas: 5, periodo: 'seca' },
    ],
  },
  tratos: [{ insumo_id: 'adubo', dose_kg_ha: 200, area_ha: 10, mes: 5 }],
  sanitario: [
    { categoria_id: 'cat-vaca', mes: 4, produto_id: 'vermifugo', dose: 10, unidade_dose: 'g' },
    { categoria_id: 'cat-vaca', mes: 4, produto_id: 'vacina', dose: 2, unidade_dose: 'ml' },
  ],
  insumos: [
    { id: 'milho', nome: 'Milho moído', estoque_seguranca_kg: 100, prazo_entrega_dias: 10 },
    { id: 'ureia', nome: 'Ureia pecuária', estoque_seguranca_kg: null, prazo_entrega_dias: null },
    { id: 'adubo', nome: 'Adubo NPK', estoque_seguranca_kg: null, prazo_entrega_dias: 20 },
    { id: 'vermifugo', nome: 'Vermífugo em pó', estoque_seguranca_kg: null, prazo_entrega_dias: null },
    { id: 'vacina', nome: 'Vacina aftosa', estoque_seguranca_kg: null, prazo_entrega_dias: null },
  ],
  saldos: [
    { insumo_fazenda_id: 'milho', suplemento_id: null, quilos: 1000, sacos: null },
    { insumo_fazenda_id: 'adubo', suplemento_id: null, quilos: 5000, sacos: null },
  ],
  precos: [
    {
      id: 'milho',
      insumo: 'Milho moído',
      unidade: 't',
      preco: 1200,
      tabelaMaxima: null,
      valeDesdeIso: '2026-02-01',
      fornecedor: 'Máxima',
      historico: [],
    },
  ],
};

const SEM_REAIS: LinhasDaProjecaoDeInsumos = { ...LINHAS, reais: 'nao', precos: [] };

const SALDOS: DadosDosSaldosDaTelaDeEstoque = {
  podeVerReais: 'sim',
  atualizadoHaMin: 0,
  insumos: [],
  batidas: [],
  meses: [],
  consumo: [],
};

function insumo(linhas: LinhasDaProjecaoDeInsumos, id: string) {
  const achado = calcularProjecaoDeInsumos(linhas).insumos.find((candidato) => candidato.id === id);
  if (achado === undefined) throw new Error(`insumo ${id} fora da projeção`);
  return achado;
}

describe('E5.3 · fontes da necessidade de insumos (D-117)', () => {
  it('PAN sobre o rebanho projetado, repartido pela fórmula vigente hoje, mais a dieta planejada', () => {
    const milho = insumo(LINHAS, 'milho');
    expect(milho.necessidadeKg[3]).toBeCloseTo(1180);
    expect(insumo(LINHAS, 'ureia').necessidadeKg[3]).toBeCloseTo(120);
    expect(milho.calculo?.mes).toBe(3);
    expect(milho.calculo?.categorias[0]).toMatchObject({ categoria: 'Vaca prenhe', cabecas: 100 });
    expect(milho.calculo?.categorias[0]?.kg).toBeCloseTo(180);
  });

  it('tratos pela dose × área e sanitário em g convertido; ml fica fora e é listado', () => {
    const projecao = calcularProjecaoDeInsumos(LINHAS);
    expect(insumo(LINHAS, 'adubo').necessidadeKg[4]).toBe(2000);
    expect(insumo(LINHAS, 'vermifugo').necessidadeKg[3]).toBeCloseTo(1);
    expect(projecao.insumos.some((candidato) => candidato.id === 'vacina')).toBe(false);
    expect(projecao.semConversao).toEqual(['Vacina aftosa']);
  });

  it('ingrediente da dieta sem insumo e período sem data ficam fora da conta, por escrito', () => {
    expect(calcularProjecaoDeInsumos(LINHAS).fontesForaDaConta).toEqual([
      'Dieta "Confinamento": Silagem sem insumo cadastrado',
      'Dieta "Recria": período sem data de início',
    ]);
    expect(inicioDoPeriodo('2026-07-01 a 2026-10-31')).toBe('2026-07-01');
    expect(inicioDoPeriodo('31/02/2026')).toBeUndefined();
  });

  it('sem rebanho ativo, o PAN usa o rebanho planejado', () => {
    const planejado = calcularProjecaoDeInsumos({ ...LINHAS, rebanhoProjetado: null, dieta: {} });
    expect(planejado.rebanho).toBe('planejado');
    expect(planejado.insumos.find((candidato) => candidato.id === 'milho')?.necessidadeKg[3]).toBeCloseTo(1798.2);
  });
});

describe('E5.3 · compra e desembolso (D-116, D-313, D-115, D-054)', () => {
  it('data limite = dia do furo no estoque de segurança menos o prazo do insumo', () => {
    expect(insumo(LINHAS, 'milho').compra).toEqual({
      situacao: 'compra',
      furaEm: '2026-04-23',
      comprarAte: '2026-04-13',
    });
    expect(insumo(LINHAS, 'adubo').compra).toEqual({ situacao: 'sem_furo' });
    expect(insumo(LINHAS, 'ureia').compra).toEqual({ situacao: 'saldo_desconhecido' });
  });

  it('preço da tabela do consultor só para quem vê R$; sem R$ o leitor devolve null', () => {
    expect(insumo(LINHAS, 'milho').desembolso[3]).toBeCloseTo(1416);
    const semReais = insumo(SEM_REAIS, 'milho');
    expect(semReais.precoKg).toBeNull();
    expect(semReais.desembolso.every((valor) => valor === null)).toBe(true);
    const tela = dadosDaProjecao(calcularProjecaoDeInsumos(SEM_REAIS));
    expect(tela.insumos.every((linha) => linha.precoPorT === null && linha.precoPorKg === null)).toBe(true);
    expect(estoqueDaFazenda(SALDOS, calcularProjecaoDeInsumos(SEM_REAIS)).desembolsoEstimado).toBeNull();
    expect(estoqueDaFazenda(SALDOS, calcularProjecaoDeInsumos(SEM_REAIS)).compras[0]?.custoEstimado).toBeNull();
  });

  it('ENG-114 · T-251 e T-405 dão a mesma data de compra para o mesmo cenário', () => {
    const projecao = calcularProjecaoDeInsumos(LINHAS);
    const daT251 = dadosDaProjecao(projecao).insumos.flatMap((linha) =>
      'dataIso' in linha.compra ? [[linha.nome, linha.compra.rotuloDaData] as const] : [],
    );
    const compras = estoqueDaFazenda(SALDOS, projecao).compras;
    const daT405 = compras.map((compra) => [compra.insumo, compra.dataLimite] as const);
    expect(daT251).toEqual([['Milho moído', '13/04']]);
    expect(daT405).toEqual(daT251);
  });

  it('T-405 · compra com quantidade, custo e dias até o furo', () => {
    const [compra] = estoqueDaFazenda(SALDOS, calcularProjecaoDeInsumos(LINHAS)).compras;
    expect(compra).toMatchObject({ urgencia: 'warning', quantidade: '≈ 280 kg até dez', diasQueDura: 39 });
    expect(compra?.custoEstimado).toBeCloseTo(336);
  });
});

function abrirT251(linhas: LinhasDaProjecaoDeInsumos) {
  const conteudo = dadosDaProjecao(calcularProjecaoDeInsumos(linhas));
  render(
    <MemoryRouter>
      <ResumoDaProjecao conteudo={conteudo} />
      <TabelaDaProjecao conteudo={conteudo} aoVerCalculo={() => undefined} />
      <AvisosDaProjecao conteudo={conteudo} />
    </MemoryRouter>,
  );
}

describe('T-251 · tela da projeção com dados reais', () => {
  it('com R$: necessidade por mês, data limite, saldo desconhecido e desembolso', () => {
    abrirT251(LINHAS);
    expect(screen.getByText('13/04 · fura em 23/04')).toBeTruthy();
    expect(screen.getAllByText('saldo inicial desconhecido').length).toBe(2);
    expect(screen.getByText('saldo cobre o ano')).toBeTruthy();
    expect(screen.getByText('Desembolso (R$)')).toBeTruthy();
    expect(screen.getByText('até 13/04')).toBeTruthy();
    expect(screen.getByText('Vacina aftosa')).toBeTruthy();
    expect(screen.getByText('Dieta "Recria": período sem data de início')).toBeTruthy();
  });

  it('sem R$: nenhum valor em reais na tela', () => {
    abrirT251(SEM_REAIS);
    expect(screen.getByText('13/04 · fura em 23/04')).toBeTruthy();
    expect(screen.queryByText('Desembolso (R$)')).toBeNull();
    expect(screen.queryByText(/R\$/)).toBeNull();
  });
});

describe('T-405 · próximas compras do dono com dados reais', () => {
  it.each([
    ['sim', 1],
    ['nao', 0],
  ] as const)('vê R$ = %s mostra %i valor em reais', (vePreco, valores) => {
    const linhas = vePreco === 'sim' ? LINHAS : SEM_REAIS;
    const estoque = estoqueDaFazenda(SALDOS, calcularProjecaoDeInsumos(linhas));
    render(
      <QuadroDasCompras compras={estoque.compras} projecao={estoque.projecao} desembolso={null} vePreco={vePreco} />,
    );
    expect(screen.getByText('até 13/04')).toBeTruthy();
    expect(screen.getByText('Milho moído')).toBeTruthy();
    expect(screen.queryAllByText(/R\$/).length).toBe(valores);
  });
});
