import { describe, expect, it } from 'vitest';
import {
  conferirVersaoEsperada,
  criarVersaoDaFormula,
  ingredientesDaSugestao,
  podeExcluirSuplemento,
  proximaVersaoDaFormula,
  validarIngredientes,
  validarSuplemento,
} from './formula.ts';

const NUCLEO = 'insumo-nucleo';
const SAL = 'insumo-sal';
const MILHO = 'insumo-milho';

const FORMULA_DO_PAN_07 = [
  { insumoFazendaId: NUCLEO, inclusao: 0.6 },
  { insumoFazendaId: SAL, inclusao: 0.4 },
];

describe('D-084 · D-085 · a fórmula da fazenda é versionada e validada no domínio', () => {
  it('aceita a fórmula do PAN-07: 60% de núcleo e 40% de sal', () => {
    expect(validarIngredientes(FORMULA_DO_PAN_07)).toEqual({ ok: true, valor: FORMULA_DO_PAN_07 });
  });

  it('recusa fórmula sem ingredientes', () => {
    expect(validarIngredientes([])).toEqual({ ok: false, erro: { codigo: 'formula_sem_ingredientes' } });
  });

  it('recusa inclusão fora de 0 a 1 e diz o insumo', () => {
    expect(validarIngredientes([{ insumoFazendaId: NUCLEO, inclusao: 1.2 }])).toEqual({
      ok: false,
      erro: { codigo: 'inclusao_fora_da_faixa', insumoFazendaId: NUCLEO, informado: 1.2 },
    });
  });

  it('recusa o mesmo insumo duas vezes', () => {
    const repetida = [
      { insumoFazendaId: NUCLEO, inclusao: 0.5 },
      { insumoFazendaId: NUCLEO, inclusao: 0.5 },
    ];

    expect(validarIngredientes(repetida)).toEqual({
      ok: false,
      erro: { codigo: 'insumo_repetido', insumoFazendaId: NUCLEO },
    });
  });

  it('recusa fórmula cujas inclusões não somam 100%', () => {
    const resultado = validarIngredientes([
      { insumoFazendaId: NUCLEO, inclusao: 0.6 },
      { insumoFazendaId: SAL, inclusao: 0.3 },
    ]);

    expect(resultado.ok).toBe(false);
    expect(!resultado.ok && resultado.erro).toMatchObject({ codigo: 'inclusao_da_formula_nao_soma_um' });
  });

  it('a próxima versão é a maior existente mais um', () => {
    expect(proximaVersaoDaFormula([{ numero: 1 }, { numero: 3 }, { numero: 2 }])).toBe(4);
    expect(proximaVersaoDaFormula([])).toBe(1);
  });

  it('grava a nova versão com o motivo informado', () => {
    const resultado = criarVersaoDaFormula({
      versoes: [{ numero: 1 }],
      ingredientes: FORMULA_DO_PAN_07,
      motivo: 'manual',
    });

    expect(resultado).toEqual({
      ok: true,
      valor: { numero: 2, motivo: 'manual', ingredientes: FORMULA_DO_PAN_07 },
    });
  });

  it('recusa gravar a versão fora de ordem, para não perder a concorrência', () => {
    expect(conferirVersaoEsperada([{ numero: 1 }, { numero: 2 }], 2)).toEqual({
      ok: false,
      erro: { codigo: 'versao_fora_de_ordem', esperada: 3, informada: 2 },
    });
  });
});

describe('D-084 · o suplemento tem nome, tipo e consumo de referência válidos', () => {
  it('aceita o suplemento mineral com 80 g de referência', () => {
    expect(validarSuplemento({ nome: ' Mineral 80 ', tipo: 'mineral', consumoReferenciaGramas: 80 })).toEqual({
      ok: true,
      valor: { nome: 'Mineral 80', tipo: 'mineral', consumoReferenciaGramas: 80 },
    });
  });

  it('recusa nome vazio e tipo fora da lista', () => {
    expect(validarSuplemento({ nome: '  ', tipo: 'mineral', consumoReferenciaGramas: 80 })).toEqual({
      ok: false,
      erro: { codigo: 'nome_do_suplemento_vazio' },
    });
    expect(validarSuplemento({ nome: 'Sal', tipo: 'sal', consumoReferenciaGramas: 80 })).toEqual({
      ok: false,
      erro: { codigo: 'tipo_de_suplemento_invalido', informado: 'sal' },
    });
  });

  it('recusa consumo de referência fora de 1 a 5.000 g/cab/dia', () => {
    expect(validarSuplemento({ nome: 'Sal', tipo: 'mineral', consumoReferenciaGramas: 0 })).toEqual({
      ok: false,
      erro: { codigo: 'consumo_de_referencia_invalido', informado: 0 },
    });
  });
});

describe('D-090 · D-308 · aceitar a sugestão cria a nova versão da fórmula', () => {
  const INSUMOS = new Map([
    ['Núcleo', NUCLEO],
    ['Milho', MILHO],
  ]);

  it('converte o kg/t da sugestão em inclusão que soma 100%', () => {
    const resultado = ingredientesDaSugestao(
      [
        { nome: 'Núcleo', paraKgPorT: 750 },
        { nome: 'Milho', paraKgPorT: 250 },
      ],
      INSUMOS,
    );

    expect(resultado).toEqual({
      ok: true,
      valor: [
        { insumoFazendaId: NUCLEO, inclusao: 0.75 },
        { insumoFazendaId: MILHO, inclusao: 0.25 },
      ],
    });
  });

  it('a versão nova da sugestão leva o motivo ajuste_fechamento', () => {
    const ingredientes = ingredientesDaSugestao([{ nome: 'Núcleo', paraKgPorT: 750 }], INSUMOS);

    expect(ingredientes.ok).toBe(true);
    const versao = criarVersaoDaFormula({
      versoes: [{ numero: 1 }],
      ingredientes: ingredientes.ok ? ingredientes.valor : [],
      motivo: 'ajuste_fechamento',
    });

    expect(versao).toMatchObject({ ok: true, valor: { numero: 2, motivo: 'ajuste_fechamento' } });
  });

  it('recusa sugestão com ingrediente que não existe no estoque da fazenda', () => {
    expect(ingredientesDaSugestao([{ nome: 'Farelo', paraKgPorT: 1000 }], INSUMOS)).toEqual({
      ok: false,
      erro: { codigo: 'insumo_desconhecido', nome: 'Farelo' },
    });
  });
});

describe('D-084 · o suplemento usado em PAN publicado não é excluído', () => {
  it('bloqueia quando algum PAN publicado usa', () => {
    expect(podeExcluirSuplemento('sim')).toEqual({
      ok: false,
      erro: { codigo: 'suplemento_usado_em_pan_publicado' },
    });
  });

  it('exclui quando nenhum PAN publicado usa', () => {
    expect(podeExcluirSuplemento('nao')).toEqual({ ok: true, valor: 'exclui' });
  });
});
