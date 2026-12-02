import { describe, expect, it } from 'vitest';
import { gramasPorCabecaDiaDeTeste } from '@central/dominio/testes';
import { ANO, FAZENDA, montarCenarioDoPan, PEDIDO, VAQUEIRO } from '../../testes/cenarioDoPan.ts';

function celulaGuardada(cenario: ReturnType<typeof montarCenarioDoPan>, categoria: string, mes: number) {
  return cenario.repositorio
    .documento(FAZENDA, ANO)
    ?.rascunho?.conteudo.celulas.find((celula) => celula.categoria === categoria && celula.mes === mes)?.celula;
}

describe('D-304 · spec 0006 (R-01, R-10) · editar a célula do PAN', () => {
  it('ao escolher o suplemento, o g/cab/dia vem com o consumo de referência dele', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);

    const editado = await cenario.editarCelulaDoPan({
      ...PEDIDO,
      categoria: 'garrote',
      mes: 1,
      celula: { tipo: 'suplemento', suplementoId: 'proteinado-p' },
    });

    expect(editado.ok).toBe(true);
    expect(celulaGuardada(cenario, 'garrote', 1)).toEqual({
      tipo: 'suplemento',
      suplemento: 'proteinado-p',
      consumo: gramasPorCabecaDiaDeTeste(1000),
    });
  });

  it('o consumo informado substitui o de referência', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);

    await cenario.editarCelulaDoPan({
      ...PEDIDO,
      categoria: 'garrote',
      mes: 2,
      celula: { tipo: 'suplemento', suplementoId: 'mineral-m', consumo: 120 },
    });

    expect(celulaGuardada(cenario, 'garrote', 2)).toEqual({
      tipo: 'suplemento',
      suplemento: 'mineral-m',
      consumo: gramasPorCabecaDiaDeTeste(120),
    });
  });

  it('D-301: grava "sem suplementação" como estado explícito', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);

    await cenario.editarCelulaDoPan({
      ...PEDIDO,
      categoria: 'bezerro_mamando',
      mes: 3,
      celula: { tipo: 'sem_suplementacao' },
    });

    expect(celulaGuardada(cenario, 'bezerro_mamando', 3)).toEqual({ tipo: 'sem_suplementacao' });
  });

  it('PAN-09: recusa consumo fora de 1 a 5.000 g sem gravar', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);

    const editado = await cenario.editarCelulaDoPan({
      ...PEDIDO,
      categoria: 'garrote',
      mes: 1,
      celula: { tipo: 'suplemento', suplementoId: 'mineral-m', consumo: 5001 },
    });

    expect(editado).toEqual({ ok: false, erro: { codigo: 'gramas_por_cabeca_dia_invalidas', informado: 5001 } });
    expect(celulaGuardada(cenario, 'garrote', 1)).toEqual({ tipo: 'vazia' });
  });

  it('suplemento sem consumo de referência exige o consumo informado', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);

    expect(
      await cenario.editarCelulaDoPan({
        ...PEDIDO,
        categoria: 'garrote',
        mes: 1,
        celula: { tipo: 'suplemento', suplementoId: 'importado' },
      }),
    ).toEqual({ ok: false, erro: { codigo: 'suplemento_sem_consumo_de_referencia', suplemento: 'importado' } });
  });

  it('recusa suplemento que não é da fazenda', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);

    expect(
      await cenario.editarCelulaDoPan({
        ...PEDIDO,
        categoria: 'garrote',
        mes: 1,
        celula: { tipo: 'suplemento', suplementoId: 'de-outra-fazenda' },
      }),
    ).toEqual({ ok: false, erro: { codigo: 'suplemento_nao_encontrado', suplemento: 'de-outra-fazenda' } });
  });

  it('recusa mês fora de 1 a 12', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);

    expect(
      await cenario.editarCelulaDoPan({ ...PEDIDO, categoria: 'garrote', mes: 13, celula: { tipo: 'vazia' } }),
    ).toEqual({ ok: false, erro: { codigo: 'mes_do_ano_invalido', informado: 13 } });
  });

  it('recusa editar PAN que não existe', async () => {
    const cenario = montarCenarioDoPan();

    expect(
      await cenario.editarCelulaDoPan({ ...PEDIDO, categoria: 'garrote', mes: 1, celula: { tipo: 'vazia' } }),
    ).toEqual({ ok: false, erro: { codigo: 'pan_nao_encontrado', fazendaId: FAZENDA, ano: ANO } });
  });

  it('D-714: quem não pode editar o PAN não edita', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);

    const editado = await cenario.editarCelulaDoPan({
      ...PEDIDO,
      usuario: VAQUEIRO,
      categoria: 'garrote',
      mes: 1,
      celula: { tipo: 'sem_suplementacao' },
    });

    expect(editado.ok).toBe(false);
    expect(celulaGuardada(cenario, 'garrote', 1)).toEqual({ tipo: 'vazia' });
  });

  it('D-724 · duas edições sobre a mesma revisão do rascunho: a segunda é recusada e a primeira não some', async () => {
    const cenario = montarCenarioDoPan();
    await cenario.criarRascunhoDoPan(PEDIDO);
    const revisaoLida = cenario.repositorio.revisao(FAZENDA, ANO);

    const primeira = await cenario.editarCelulaDoPan({
      ...PEDIDO,
      revisao: revisaoLida,
      categoria: 'garrote',
      mes: 10,
      celula: { tipo: 'sem_suplementacao' },
    });
    const segunda = await cenario.editarCelulaDoPan({
      ...PEDIDO,
      revisao: revisaoLida,
      categoria: 'garrote',
      mes: 11,
      celula: { tipo: 'sem_suplementacao' },
    });

    expect(primeira.ok && primeira.valor.revisao).toBe(revisaoLida + 1);
    expect(segunda).toEqual({ ok: false, erro: { codigo: 'rascunho_desatualizado', revisaoEsperada: revisaoLida } });
    expect(celulaGuardada(cenario, 'garrote', 10)).toEqual({ tipo: 'sem_suplementacao' });
    expect(celulaGuardada(cenario, 'garrote', 11)).toEqual({ tipo: 'vazia' });
  });
});
