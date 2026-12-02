import { describe, expect, it } from 'vitest';
import { instanteDeTeste } from '@central/dominio/testes';
import {
  AGORA,
  CONSULTOR,
  CONSULTOR_SECUNDARIO,
  DIRETORIA_TECNICA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  montarCenarioDosPadroes,
  publicarPadraoDoNucleo,
} from '../../testes/cenarioDosPadroes.ts';

const AJUSTE = {
  justificativa: 'Fazenda no Pantanal: oferta maior por causa da inundação',
  valores: { ofertaDeForragemNasAguas: 0.073, ofertaDeForragemNaSeca: 0.063 },
};

const PEDIDO = { usuario: CONSULTOR, fazendaId: FAZENDA_DA_CARTEIRA, ajuste: AJUSTE } as const;

describe('D-048 · D-916 · ajustarPadraoDaFazenda: ajuste local com justificativa, autor e data', () => {
  it('registra o ajuste com a justificativa, o autor e a hora do relógio', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);

    const ajustado = await cenario.ajustarPadraoDaFazenda(PEDIDO);

    const registrado = { ajuste: AJUSTE, autorId: CONSULTOR.id, registradoEm: instanteDeTeste(AGORA) };
    expect(ajustado).toEqual({ ok: true, valor: registrado });
    expect(cenario.ajustes.ajuste(FAZENDA_DA_CARTEIRA)).toEqual(registrado);
  });

  it('um ajuste novo substitui o anterior da fazenda', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);
    await cenario.ajustarPadraoDaFazenda(PEDIDO);
    const consumo = { justificativa: 'Gado de raça leiteira come menos pasto', valores: { consumoDoPesoVivo: 0.022 } };

    await cenario.ajustarPadraoDaFazenda({ ...PEDIDO, usuario: CONSULTOR_SECUNDARIO, ajuste: consumo });

    expect(cenario.ajustes.ajuste(FAZENDA_DA_CARTEIRA)).toEqual({
      ajuste: consumo,
      autorId: CONSULTOR_SECUNDARIO.id,
      registradoEm: instanteDeTeste(AGORA),
    });
  });

  it.each(['', '   '])('recusa ajuste com justificativa %j e não grava', async (justificativa) => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);

    expect(await cenario.ajustarPadraoDaFazenda({ ...PEDIDO, ajuste: { ...AJUSTE, justificativa } })).toEqual({
      ok: false,
      erro: {
        codigo: 'ajuste_local_sem_justificativa',
        acao: 'ajustar_padrao_da_fazenda',
        fazendaId: FAZENDA_DA_CARTEIRA,
      },
    });
    expect(cenario.ajustes.ajuste(FAZENDA_DA_CARTEIRA)).toBeUndefined();
  });

  it('recusa ajuste sem nenhum valor', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);

    expect(await cenario.ajustarPadraoDaFazenda({ ...PEDIDO, ajuste: { ...AJUSTE, valores: {} } })).toEqual({
      ok: false,
      erro: { codigo: 'ajuste_local_sem_valor' },
    });
  });

  it('recusa valor inválido no ajuste e não grava', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);

    const ajustado = await cenario.ajustarPadraoDaFazenda({
      ...PEDIDO,
      ajuste: { ...AJUSTE, valores: { consumoDoPesoVivo: 0 } },
    });

    expect(ajustado).toEqual({
      ok: false,
      erro: { codigo: 'parametro_de_manejo_invalido', campo: 'consumoDoPesoVivo', informado: 0 },
    });
    expect(cenario.ajustes.ajuste(FAZENDA_DA_CARTEIRA)).toBeUndefined();
  });

  it('recusa ajuste antes de o padrão ter versão publicada', async () => {
    const cenario = montarCenarioDosPadroes();

    expect(await cenario.ajustarPadraoDaFazenda(PEDIDO)).toEqual({
      ok: false,
      erro: { codigo: 'padrao_sem_versao_publicada' },
    });
  });

  it('devolve a falha de conexão ao gravar o ajuste', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);
    cenario.ajustes.falharAoLer({ codigo: 'sem_conexao' });

    expect(await cenario.ajustarPadraoDaFazenda(PEDIDO)).toEqual({ ok: false, erro: { codigo: 'sem_conexao' } });
  });
});

describe('D-040 · D-046 · só o consultor faz ajuste local, e só em fazenda da carteira', () => {
  it('o consultor é recusado em fazenda de outra carteira', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);

    expect(await cenario.ajustarPadraoDaFazenda({ ...PEDIDO, fazendaId: FAZENDA_DE_OUTRA_CARTEIRA })).toEqual({
      ok: false,
      erro: {
        codigo: 'sem_vinculo_com_a_fazenda',
        acao: 'ajustar_padrao_da_fazenda',
        fazendaId: FAZENDA_DE_OUTRA_CARTEIRA,
      },
    });
    expect(cenario.ajustes.ajuste(FAZENDA_DE_OUTRA_CARTEIRA)).toBeUndefined();
  });

  it('a diretoria técnica publica o padrão, mas não ajusta a fazenda', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);

    expect((await cenario.ajustarPadraoDaFazenda({ ...PEDIDO, usuario: DIRETORIA_TECNICA })).ok).toBe(false);
    expect(cenario.ajustes.ajuste(FAZENDA_DA_CARTEIRA)).toBeUndefined();
  });
});
