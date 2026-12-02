import { describe, expect, it } from 'vitest';
import { diaDeTeste, dosePorHectareDeTeste, hectaresDeTeste, mesDoAnoDeTeste, quilosDeTeste } from '../testes/index.ts';
import {
  criarDosePorHectare,
  planejadoExecutadoDaOperacao,
  quantidadePlanejada,
  registrarTratoExecutado,
  VERSAO_REGRA_DOS_TRATOS,
  type OperacaoDoTrato,
  type TratoExecutado,
} from './tratoExecutado.ts';

const ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA: OperacaoDoTrato = {
  id: 'adubacao-out-26',
  nome: 'Adubação de manutenção out/26',
  insumoId: 'ureia',
  dosePorHectare: dosePorHectareDeTeste(150),
  mes: mesDoAnoDeTeste(10),
  pastos: [{ pastoId: 'pasto-1', area: hectaresDeTeste(40) }],
};

const FEITO_25_HA_COM_3750_KG: TratoExecutado = {
  operacaoId: 'adubacao-out-26',
  pastoId: 'pasto-1',
  dia: diaDeTeste('2026-10-08'),
  areaFeita: hectaresDeTeste(25),
  quantidade: quilosDeTeste(3750),
};

describe('D-099a · D-327 · criarDosePorHectare: o consultor informa a dose em kg/ha', () => {
  it('aceita 150 kg/ha', () => {
    expect(criarDosePorHectare(150)).toEqual({ ok: true, valor: 150 });
  });

  it.each([0, -10, Number.NaN, Number.POSITIVE_INFINITY])('recusa a dose %s', (informado) => {
    expect(criarDosePorHectare(informado)).toEqual({
      ok: false,
      erro: { codigo: 'dose_por_hectare_invalida', informado },
    });
  });
});

describe('D-099a · quantidadePlanejada: o sistema multiplica a dose pela área', () => {
  it('150 kg/ha em pasto de 40 ha planeja 6.000 kg', () => {
    expect(quantidadePlanejada(dosePorHectareDeTeste(150), hectaresDeTeste(40))).toBe(6000);
  });
});

describe('D-328 · planejadoExecutadoDaOperacao: o plano mostra planejado × executado', () => {
  it('operação com 150 kg/ha em pasto de 40 ha planeja 6.000 kg; feito 25 ha com 3.750 kg mostra 62,5% executado', () => {
    expect(
      planejadoExecutadoDaOperacao(ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA, [FEITO_25_HA_COM_3750_KG]),
    ).toEqual({
      operacaoId: 'adubacao-out-26',
      pastos: [
        {
          pastoId: 'pasto-1',
          planejado: { area: 40, quantidade: 6000 },
          executado: { area: 25, quantidade: 3750 },
          fracaoExecutada: 0.625,
        },
      ],
      total: {
        planejado: { area: 40, quantidade: 6000 },
        executado: { area: 25, quantidade: 3750 },
        fracaoExecutada: 0.625,
      },
    });
  });

  it('sem execução, o pasto está 0% executado', () => {
    const resumo = planejadoExecutadoDaOperacao(ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA, []);

    expect(resumo.total).toEqual({
      planejado: { area: 40, quantidade: 6000 },
      executado: { area: 0, quantidade: 0 },
      fracaoExecutada: 0,
    });
  });

  it('execuções parciais somam: 25 ha + 15 ha fecham 100%', () => {
    const resto: TratoExecutado = {
      ...FEITO_25_HA_COM_3750_KG,
      dia: diaDeTeste('2026-10-20'),
      areaFeita: hectaresDeTeste(15),
      quantidade: quilosDeTeste(2250),
    };
    const resumo = planejadoExecutadoDaOperacao(ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA, [
      FEITO_25_HA_COM_3750_KG,
      resto,
    ]);

    expect(resumo.total).toMatchObject({ executado: { area: 40, quantidade: 6000 }, fracaoExecutada: 1 });
  });

  it('o executado é medido pela área feita: dose maior que a planejada não passa de 100%', () => {
    const comDoseMaior: TratoExecutado = {
      ...FEITO_25_HA_COM_3750_KG,
      areaFeita: hectaresDeTeste(40),
      quantidade: quilosDeTeste(7000),
    };
    const resumo = planejadoExecutadoDaOperacao(ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA, [comDoseMaior]);

    expect(resumo.total).toMatchObject({ executado: { area: 40, quantidade: 7000 }, fracaoExecutada: 1 });
  });

  it('com dois pastos, o total soma os dois e cada pasto tem o seu planejado × executado', () => {
    const doisPastos: OperacaoDoTrato = {
      ...ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA,
      pastos: [
        { pastoId: 'pasto-1', area: hectaresDeTeste(40) },
        { pastoId: 'pasto-2', area: hectaresDeTeste(60) },
      ],
    };
    const resumo = planejadoExecutadoDaOperacao(doisPastos, [FEITO_25_HA_COM_3750_KG]);

    expect(resumo.pastos.map((pasto) => [pasto.pastoId, pasto.planejado.quantidade, pasto.fracaoExecutada])).toEqual([
      ['pasto-1', 6000, 0.625],
      ['pasto-2', 9000, 0],
    ]);
    expect(resumo.total).toEqual({
      planejado: { area: 100, quantidade: 15000 },
      executado: { area: 25, quantidade: 3750 },
      fracaoExecutada: 0.25,
    });
  });

  it('execução de outra operação ou de pasto fora da operação não conta', () => {
    const deOutraOperacao = { ...FEITO_25_HA_COM_3750_KG, operacaoId: 'calagem' };
    const deOutroPasto = { ...FEITO_25_HA_COM_3750_KG, pastoId: 'pasto-9' };
    const resumo = planejadoExecutadoDaOperacao(ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA, [
      deOutraOperacao,
      deOutroPasto,
    ]);

    expect(resumo.total.executado).toEqual({ area: 0, quantidade: 0 });
  });
});

describe('D-328 · D-099a · registrarTratoExecutado: a fazenda informa dia, área feita e quantidade, e o insumo sai do estoque', () => {
  it('registra 25 ha com 3.750 kg e baixa 3.750 kg do insumo da operação', () => {
    expect(
      registrarTratoExecutado(
        ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA,
        {
          pastoId: 'pasto-1',
          dia: diaDeTeste('2026-10-08'),
          areaFeita: hectaresDeTeste(25),
          quantidade: quilosDeTeste(3750),
        },
        [],
      ),
    ).toEqual({
      ok: true,
      valor: {
        trato: FEITO_25_HA_COM_3750_KG,
        baixaDeEstoque: { insumoId: 'ureia', quantidade: 3750, destino: 'trato', dia: '2026-10-08' },
      },
    });
  });

  it('área feita maior que a área do pasto é recusada (41 ha em pasto de 40 ha)', () => {
    expect(
      registrarTratoExecutado(
        ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA,
        {
          pastoId: 'pasto-1',
          dia: diaDeTeste('2026-10-08'),
          areaFeita: hectaresDeTeste(41),
          quantidade: quilosDeTeste(6150),
        },
        [],
      ),
    ).toEqual({
      ok: false,
      erro: {
        codigo: 'area_feita_maior_que_o_pasto',
        pastoId: 'pasto-1',
        areaDoPasto: 40,
        areaJaFeita: 0,
        areaFeita: 41,
      },
    });
  });

  it('aceita a área feita igual à área do pasto (40 ha)', () => {
    const resultado = registrarTratoExecutado(
      ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA,
      {
        pastoId: 'pasto-1',
        dia: diaDeTeste('2026-10-08'),
        areaFeita: hectaresDeTeste(40),
        quantidade: quilosDeTeste(6000),
      },
      [],
    );

    expect(resultado.ok).toBe(true);
  });

  it('na execução parcial, a área já feita conta: 25 ha feitos + 16 ha passam dos 40 ha e são recusados', () => {
    const resultado = registrarTratoExecutado(
      ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA,
      {
        pastoId: 'pasto-1',
        dia: diaDeTeste('2026-10-20'),
        areaFeita: hectaresDeTeste(16),
        quantidade: quilosDeTeste(2400),
      },
      [FEITO_25_HA_COM_3750_KG],
    );

    expect(resultado).toEqual({
      ok: false,
      erro: {
        codigo: 'area_feita_maior_que_o_pasto',
        pastoId: 'pasto-1',
        areaDoPasto: 40,
        areaJaFeita: 25,
        areaFeita: 16,
      },
    });
  });

  it('na execução parcial, 25 ha feitos + 15 ha completam o pasto e são aceitos', () => {
    const resultado = registrarTratoExecutado(
      ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA,
      {
        pastoId: 'pasto-1',
        dia: diaDeTeste('2026-10-20'),
        areaFeita: hectaresDeTeste(15),
        quantidade: quilosDeTeste(2250),
      },
      [FEITO_25_HA_COM_3750_KG],
    );

    expect(resultado.ok && resultado.valor.baixaDeEstoque.quantidade).toBe(2250);
  });

  it('recusa a execução num pasto que não está na operação', () => {
    expect(
      registrarTratoExecutado(
        ADUBACAO_DE_150_KG_POR_HA_NO_PASTO_DE_40_HA,
        {
          pastoId: 'pasto-9',
          dia: diaDeTeste('2026-10-08'),
          areaFeita: hectaresDeTeste(5),
          quantidade: quilosDeTeste(750),
        },
        [],
      ),
    ).toEqual({
      ok: false,
      erro: { codigo: 'pasto_fora_da_operacao', operacaoId: 'adubacao-out-26', pastoId: 'pasto-9' },
    });
  });
});

describe('ENG-027 · VERSAO_REGRA_DOS_TRATOS', () => {
  it('começa na versão 1', () => {
    expect(VERSAO_REGRA_DOS_TRATOS).toBe(1);
  });
});
