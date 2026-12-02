import { describe, expect, it } from 'vitest';
import {
  AGORA,
  BRAQUIARAO,
  CONSULTOR_DE_OUTRA_FAZENDA,
  FAZENDA,
  GERENTE,
  MOMBACA,
  montarCenarioDoCadastro,
  PASTO,
  RESPONSAVEL,
} from '../../testes/cenarioDoCadastro.ts';

const CASAS_DECIMAIS = 6;

const PEDIDO = {
  usuario: RESPONSAVEL,
  fazendaId: FAZENDA,
  pastoId: PASTO,
  forrageiraId: BRAQUIARAO,
  fracaoDaAreaEfetiva: 0.8,
  justificativa: 'Cadastro conferido na visita de dezembro',
  valores: {},
} as const;

const AJUSTE_DA_BAIXADA = {
  justificativa: 'Pasto 17 em baixada úmida produz menos que a tabela',
  valores: { producaoPotencial: 9500, diferimento: 4000 },
} as const;

describe('D-913 · ajustarParametrosDoPasto · forrageira, área efetiva e ajuste local com justificativa', () => {
  it('troca a forrageira e a área efetiva sem ajuste e devolve o suporte do padrão Máxima', async () => {
    const cenario = montarCenarioDoCadastro();

    const ajustado = await cenario.ajustarParametrosDoPasto(PEDIDO);

    expect(ajustado.ok).toBe(true);
    if (!ajustado.ok) return;
    expect(ajustado.valor.areaEfetiva).toBeCloseTo(80, CASAS_DECIMAIS);
    expect(ajustado.valor.suporte.nasAguas).toBeCloseTo(600, CASAS_DECIMAIS);
    expect(ajustado.valor.suporte.naSeca).toBeCloseTo(6500 / 215 / 0.05, CASAS_DECIMAIS);
    expect(cenario.cadastro.parametrosGuardados()).toEqual([
      {
        fazendaId: FAZENDA,
        pastoId: PASTO,
        forrageiraId: BRAQUIARAO,
        fracaoDaAreaEfetiva: 0.8,
        ajuste: null,
        autorId: RESPONSAVEL.id,
        ajustadoEm: AGORA,
      },
    ]);
  });

  it('D-048: ajusta produção e diferimento do pasto com justificativa, autor e hora, e o suporte muda', async () => {
    const cenario = montarCenarioDoCadastro();

    const ajustado = await cenario.ajustarParametrosDoPasto({ ...PEDIDO, ...AJUSTE_DA_BAIXADA });

    expect(ajustado.ok).toBe(true);
    if (!ajustado.ok) return;
    expect(ajustado.valor.parametros.producaoPotencial).toBe(9500);
    expect(ajustado.valor.suporte.nasAguas).toBeCloseTo((9500 - 4000) / 150 / 0.05, CASAS_DECIMAIS);
    expect(ajustado.valor.suporte.naSeca).toBeCloseTo(4000 / 215 / 0.05, CASAS_DECIMAIS);
    expect(cenario.cadastro.parametrosGuardados()[0]?.ajuste).toEqual(AJUSTE_DA_BAIXADA);
  });

  it('D-916: ajusta a oferta de forragem do pasto nas duas épocas', async () => {
    const cenario = montarCenarioDoCadastro();

    const ajustado = await cenario.ajustarParametrosDoPasto({
      ...PEDIDO,
      valores: { ofertaDeForragemNasAguas: 0.06, ofertaDeForragemNaSeca: 0.04 },
    });

    expect(ajustado.ok).toBe(true);
    if (!ajustado.ok) return;
    expect(ajustado.valor.suporte.nasAguas).toBeCloseTo(4500 / 150 / 0.06, CASAS_DECIMAIS);
    expect(ajustado.valor.suporte.naSeca).toBeCloseTo(6500 / 215 / 0.04, CASAS_DECIMAIS);
  });

  it('D-048: sem justificativa o ajuste é recusado e nada é gravado', async () => {
    const cenario = montarCenarioDoCadastro();

    const ajustado = await cenario.ajustarParametrosDoPasto({ ...PEDIDO, ...AJUSTE_DA_BAIXADA, justificativa: '  ' });

    expect(ajustado).toEqual({
      ok: false,
      erro: { codigo: 'ajuste_local_sem_justificativa', acao: 'ajustar_parametros_do_pasto', fazendaId: FAZENDA },
    });
    expect(cenario.cadastro.parametrosGuardados()).toEqual([]);
  });

  it('D-913: diferimento ajustado acima da produção é recusado e nada é gravado', async () => {
    const cenario = montarCenarioDoCadastro();

    const ajustado = await cenario.ajustarParametrosDoPasto({
      ...PEDIDO,
      valores: { producaoPotencial: 5000, diferimento: 6000 },
    });

    expect(ajustado).toEqual({
      ok: false,
      erro: { codigo: 'diferimento_acima_da_producao_potencial', diferimento: 6000, producaoPotencial: 5000 },
    });
    expect(cenario.cadastro.parametrosGuardados()).toEqual([]);
  });

  it('D-098: área efetiva zerada é recusada', async () => {
    const cenario = montarCenarioDoCadastro();

    const ajustado = await cenario.ajustarParametrosDoPasto({ ...PEDIDO, fracaoDaAreaEfetiva: 0 });

    expect(ajustado).toEqual({ ok: false, erro: { codigo: 'area_efetiva_zerada', areaFormada: 100 } });
    expect(cenario.cadastro.parametrosGuardados()).toEqual([]);
  });

  it('D-098: área efetiva acima de 100% é recusada', async () => {
    const cenario = montarCenarioDoCadastro();

    const ajustado = await cenario.ajustarParametrosDoPasto({ ...PEDIDO, fracaoDaAreaEfetiva: 1.2 });

    expect(ajustado).toEqual({ ok: false, erro: { codigo: 'fracao_invalida', informado: 1.2 } });
  });

  it('forrageira fora do catálogo vigente é recusada', async () => {
    const cenario = montarCenarioDoCadastro();

    const ajustado = await cenario.ajustarParametrosDoPasto({ ...PEDIDO, forrageiraId: 'capim-inexistente' });

    expect(ajustado).toEqual({
      ok: false,
      erro: { codigo: 'forrageira_nao_encontrada', forrageiraId: 'capim-inexistente' },
    });
  });

  it('pasto de outra fazenda ou inexistente é recusado', async () => {
    const cenario = montarCenarioDoCadastro();

    const ajustado = await cenario.ajustarParametrosDoPasto({ ...PEDIDO, pastoId: 'pasto-inexistente' });

    expect(ajustado).toEqual({
      ok: false,
      erro: { codigo: 'pasto_nao_encontrado', fazendaId: FAZENDA, pastoId: 'pasto-inexistente' },
    });
  });

  it('D-910: no núcleo o perfil da fazenda não ajusta o pasto e nada é gravado', async () => {
    const cenario = montarCenarioDoCadastro();

    const ajustado = await cenario.ajustarParametrosDoPasto({ ...PEDIDO, usuario: GERENTE });

    expect(ajustado).toEqual({
      ok: false,
      erro: { codigo: 'acao_fora_do_perfil', acao: 'ajustar_parametros_do_pasto', fazendaId: FAZENDA },
    });
    expect(cenario.cadastro.parametrosGuardados()).toEqual([]);
  });

  it('consultor sem vínculo com a fazenda é recusado antes de qualquer leitura', async () => {
    const cenario = montarCenarioDoCadastro();
    cenario.cadastro.falharAoAcessar({ codigo: 'sem_conexao' });

    const ajustado = await cenario.ajustarParametrosDoPasto({ ...PEDIDO, usuario: CONSULTOR_DE_OUTRA_FAZENDA });

    expect(ajustado).toEqual({
      ok: false,
      erro: { codigo: 'sem_vinculo_com_a_fazenda', acao: 'ajustar_parametros_do_pasto', fazendaId: FAZENDA },
    });
  });

  it('sem conexão devolve a falha e nada é gravado', async () => {
    const cenario = montarCenarioDoCadastro();
    cenario.cadastro.falharAoAcessar({ codigo: 'sem_conexao' });

    const ajustado = await cenario.ajustarParametrosDoPasto(PEDIDO);

    expect(ajustado).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
    expect(cenario.cadastro.parametrosGuardados()).toEqual([]);
  });
});

describe('D-913 · T-231 · conferirAjusteDoPasto · a tela confere o suporte novo antes de salvar', () => {
  it('devolve o mesmo suporte que o ajuste vai gravar, sem gravar nada', async () => {
    const cenario = montarCenarioDoCadastro();

    const conferido = await cenario.conferirAjusteDoPasto({ ...PEDIDO, forrageiraId: MOMBACA, valores: {} });

    expect(conferido.ok).toBe(true);
    if (!conferido.ok) return;
    expect(conferido.valor.suporte.nasAguas).toBeCloseTo(9000 / 150 / 0.05, CASAS_DECIMAIS);
    expect(conferido.valor.suporte.naSeca).toBeCloseTo(9000 / 215 / 0.05, CASAS_DECIMAIS);
    expect(cenario.cadastro.parametrosGuardados()).toEqual([]);
    expect(await cenario.ajustarParametrosDoPasto({ ...PEDIDO, forrageiraId: MOMBACA })).toEqual(conferido);
  });

  it('D-910: quem não pode ajustar o pasto também não confere', async () => {
    const cenario = montarCenarioDoCadastro();

    const conferido = await cenario.conferirAjusteDoPasto({ ...PEDIDO, usuario: GERENTE });

    expect(conferido.ok).toBe(false);
  });
});
