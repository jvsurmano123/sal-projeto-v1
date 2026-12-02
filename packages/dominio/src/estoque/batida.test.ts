import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { criarSacos, type Sacos } from '../nutricao/sacos.ts';
import { diaDeTeste, idDeEventoDeTeste, pesoDoSacoDeTeste, quilosDeTeste, reaisPorKgDeTeste } from '../testes/index.ts';
import {
  baixarProdutoPronto,
  PRODUTO_PRONTO_VAZIO,
  registrarBatida,
  versaoDaFormulaNoDia,
  type ProdutoPronto,
  type SaldosDosIngredientes,
  type VersaoDaFormula,
} from './batida.ts';
import { custoMedio, registrarEntrada, SALDO_VAZIO, type SaldoDoInsumo } from './saldoDoInsumo.ts';
import { VERSAO_REGRA_DO_ESTOQUE } from './versaoDaRegra.ts';

function valorDe<T>(resultado: { readonly ok: true; readonly valor: T } | { readonly ok: false }): T {
  if (!resultado.ok) {
    throw new ErroInterno('esperava sucesso');
  }
  return resultado.valor;
}

function sacos(quantidade: number): Sacos {
  return valorDe(criarSacos(quantidade));
}

function saldoEmKg(quilos: number): SaldoDoInsumo {
  return valorDe(
    registrarEntrada(SALDO_VAZIO, {
      entradaId: idDeEventoDeTeste(quilos),
      embalagens: quilos,
      embalagem: { nome: 'kg', peso: pesoDoSacoDeTeste(1) },
      preco: reaisPorKgDeTeste(2),
    }),
  );
}

const FORMULA_V2: VersaoDaFormula = {
  versao: 2,
  vigenteDesde: diaDeTeste('2026-10-01'),
  ingredientes: [
    { insumoId: 'nucleo', quilosPorSaco: quilosDeTeste(6) },
    { insumoId: 'sal', quilosPorSaco: quilosDeTeste(14) },
    { insumoId: 'milho', quilosPorSaco: quilosDeTeste(10) },
  ],
};

const FORMULA_V3: VersaoDaFormula = {
  versao: 3,
  vigenteDesde: diaDeTeste('2026-12-01'),
  ingredientes: [
    { insumoId: 'nucleo', quilosPorSaco: quilosDeTeste(5) },
    { insumoId: 'sal', quilosPorSaco: quilosDeTeste(15) },
    { insumoId: 'milho', quilosPorSaco: quilosDeTeste(10) },
  ],
};

const VERSOES = [FORMULA_V2, FORMULA_V3];

const INGREDIENTES: SaldosDosIngredientes = {
  nucleo: saldoEmKg(250),
  sal: saldoEmKg(1000),
  milho: saldoEmKg(400),
};

const PRODUTO_COM_6_SACOS_V2: ProdutoPronto = {
  camadas: [{ versaoDaFormula: 2, sacos: sacos(6), produzidaEm: diaDeTeste('2026-11-20') }],
};

describe('D-113 · batida baixa os ingredientes e cria produto pronto em sacos', () => {
  it('batida de 40 sacos com a fórmula v3 baixa os ingredientes e cria uma camada de 40 sacos v3', () => {
    const batida = valorDe(
      registrarBatida({
        ingredientes: INGREDIENTES,
        produtoPronto: PRODUTO_PRONTO_VAZIO,
        versoes: VERSOES,
        sacos: sacos(40),
        dia: diaDeTeste('2026-12-02'),
      }),
    );

    expect(batida.ingredientes['nucleo']?.quilos).toBe(50);
    expect(batida.ingredientes['sal']?.quilos).toBe(400);
    expect(batida.ingredientes['milho']?.quilos).toBe(0);
    expect(batida.produtoPronto.camadas).toEqual([
      { versaoDaFormula: 3, sacos: 40, produzidaEm: diaDeTeste('2026-12-02') },
    ]);
    expect(batida.consumo).toEqual([
      { insumoId: 'nucleo', quilos: 200 },
      { insumoId: 'sal', quilos: 600 },
      { insumoId: 'milho', quilos: 400 },
    ]);
    expect(batida.versaoDaFormula).toBe(3);
    expect(batida.versaoDaRegra).toBe(VERSAO_REGRA_DO_ESTOQUE);
  });

  it('a batida não muda o custo médio dos ingredientes', () => {
    const batida = valorDe(
      registrarBatida({
        ingredientes: INGREDIENTES,
        produtoPronto: PRODUTO_PRONTO_VAZIO,
        versoes: VERSOES,
        sacos: sacos(40),
        dia: diaDeTeste('2026-12-02'),
      }),
    );

    expect(batida.ingredientes['nucleo'] && custoMedio(batida.ingredientes['nucleo'])).toBe(2);
  });

  it('ingrediente insuficiente bloqueia a batida com o motivo: o que falta, quanto precisa e quanto tem', () => {
    expect(
      registrarBatida({
        ingredientes: { nucleo: saldoEmKg(150), sal: saldoEmKg(1000) },
        produtoPronto: PRODUTO_PRONTO_VAZIO,
        versoes: VERSOES,
        sacos: sacos(40),
        dia: diaDeTeste('2026-12-02'),
      }),
    ).toEqual({
      ok: false,
      erro: {
        codigo: 'ingrediente_insuficiente',
        faltas: [
          { insumoId: 'nucleo', necessario: 200, disponivel: 150 },
          { insumoId: 'milho', necessario: 400, disponivel: 0 },
        ],
      },
    });
  });

  it('batida de zero sacos é recusada', () => {
    expect(
      registrarBatida({
        ingredientes: INGREDIENTES,
        produtoPronto: PRODUTO_PRONTO_VAZIO,
        versoes: VERSOES,
        sacos: sacos(0),
        dia: diaDeTeste('2026-12-02'),
      }),
    ).toEqual({ ok: false, erro: { codigo: 'batida_sem_sacos' } });
  });

  it('batida antes de qualquer versão vigente da fórmula é recusada', () => {
    expect(
      registrarBatida({
        ingredientes: INGREDIENTES,
        produtoPronto: PRODUTO_PRONTO_VAZIO,
        versoes: VERSOES,
        sacos: sacos(1),
        dia: diaDeTeste('2026-09-30'),
      }),
    ).toEqual({ ok: false, erro: { codigo: 'sem_formula_vigente', dia: diaDeTeste('2026-09-30') } });
  });
});

describe('D-308 · D-309 · fórmula nova vale na próxima batida e as camadas antigas continuam válidas até acabar', () => {
  it('a versão da batida é a vigente no dia: v2 até 30/11, v3 a partir de 01/12', () => {
    expect(versaoDaFormulaNoDia(VERSOES, diaDeTeste('2026-11-30'))?.versao).toBe(2);
    expect(versaoDaFormulaNoDia(VERSOES, diaDeTeste('2026-12-01'))?.versao).toBe(3);
    expect(versaoDaFormulaNoDia([FORMULA_V3, FORMULA_V2], diaDeTeste('2026-12-01'))?.versao).toBe(3);
    expect(versaoDaFormulaNoDia(VERSOES, diaDeTeste('2026-09-30'))).toBeUndefined();
  });

  it('com duas versões publicadas no mesmo dia, vale a de número maior', () => {
    const v4NoMesmoDia: VersaoDaFormula = { ...FORMULA_V3, versao: 4 };

    expect(versaoDaFormulaNoDia([v4NoMesmoDia, FORMULA_V3], diaDeTeste('2026-12-01'))?.versao).toBe(4);
  });

  it('batida depois da v3 cria camada v3 e mantém intacta a camada v2 que ainda tem 6 sacos', () => {
    const batida = valorDe(
      registrarBatida({
        ingredientes: INGREDIENTES,
        produtoPronto: PRODUTO_COM_6_SACOS_V2,
        versoes: VERSOES,
        sacos: sacos(40),
        dia: diaDeTeste('2026-12-02'),
      }),
    );

    expect(batida.produtoPronto.camadas).toEqual([
      { versaoDaFormula: 2, sacos: 6, produzidaEm: diaDeTeste('2026-11-20') },
      { versaoDaFormula: 3, sacos: 40, produzidaEm: diaDeTeste('2026-12-02') },
    ]);
  });

  it('batida no último dia da v2 ainda usa a v2', () => {
    const batida = valorDe(
      registrarBatida({
        ingredientes: INGREDIENTES,
        produtoPronto: PRODUTO_PRONTO_VAZIO,
        versoes: VERSOES,
        sacos: sacos(10),
        dia: diaDeTeste('2026-11-30'),
      }),
    );

    expect(batida.versaoDaFormula).toBe(2);
    expect(batida.consumo).toEqual([
      { insumoId: 'nucleo', quilos: 60 },
      { insumoId: 'sal', quilos: 140 },
      { insumoId: 'milho', quilos: 100 },
    ]);
  });
});

describe('D-309 · D-823 · distribuição baixa o produto pronto em camadas, primeiro que entra, primeiro que sai', () => {
  const COM_V2_E_V3: ProdutoPronto = {
    camadas: [
      { versaoDaFormula: 2, sacos: sacos(6), produzidaEm: diaDeTeste('2026-11-20') },
      { versaoDaFormula: 3, sacos: sacos(40), produzidaEm: diaDeTeste('2026-12-02') },
    ],
  };

  it('distribuição de 10 sacos com camadas v2 (6 sacos) e v3 (40) consome 6 da v2 e 4 da v3', () => {
    const baixa = valorDe(baixarProdutoPronto(COM_V2_E_V3, sacos(10)));

    expect(baixa.consumo).toEqual([
      { versaoDaFormula: 2, sacos: 6 },
      { versaoDaFormula: 3, sacos: 4 },
    ]);
    expect(baixa.produtoPronto.camadas).toEqual([
      { versaoDaFormula: 3, sacos: 36, produzidaEm: diaDeTeste('2026-12-02') },
    ]);
    expect(baixa.versaoDaRegra).toBe(VERSAO_REGRA_DO_ESTOQUE);
  });

  it('distribuição menor que a camada mais antiga consome só dela', () => {
    const baixa = valorDe(baixarProdutoPronto(COM_V2_E_V3, sacos(4)));

    expect(baixa.consumo).toEqual([{ versaoDaFormula: 2, sacos: 4 }]);
    expect(baixa.produtoPronto.camadas.map((camada) => camada.sacos)).toEqual([2, 40]);
  });

  it('distribuição de todo o produto pronto esvazia as camadas', () => {
    expect(valorDe(baixarProdutoPronto(COM_V2_E_V3, sacos(46))).produtoPronto).toEqual(PRODUTO_PRONTO_VAZIO);
  });

  it('distribuição maior que o produto pronto é recusada com o pedido e o disponível', () => {
    expect(baixarProdutoPronto(COM_V2_E_V3, sacos(47))).toEqual({
      ok: false,
      erro: { codigo: 'produto_pronto_insuficiente', pedido: 47, disponivel: 46 },
    });
  });

  it('distribuição de zero sacos é recusada', () => {
    expect(baixarProdutoPronto(COM_V2_E_V3, sacos(0))).toEqual({
      ok: false,
      erro: { codigo: 'distribuicao_sem_sacos' },
    });
  });
});
