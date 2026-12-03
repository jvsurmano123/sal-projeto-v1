import { describe, expect, it } from 'vitest';
import { instanteDeTeste } from '@central/dominio/testes';
import {
  AGORA,
  CONSULTOR,
  DIRETORIA_TECNICA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  montarCenarioDosPadroes,
  PADRAO_DO_NUCLEO,
  padraoComConsumo,
  PUBLICACAO,
  publicarPadraoDoNucleo,
} from '../../testes/cenarioDosPadroes.ts';

const PEDIDO = { usuario: CONSULTOR, fazendaId: FAZENDA_DA_CARTEIRA } as const;

const AJUSTE_DA_OFERTA = {
  justificativa: 'Fazenda no Pantanal: oferta maior por causa da inundação',
  valores: { ofertaDeForragemNasAguas: 0.073, ofertaDeForragemNaSeca: 0.063 },
};

describe('D-047 · D-722 · a nova versão do padrão vale na hora para a lotação e o balanço vivos', () => {
  it('sem ajuste, devolve o padrão vigente e a versão usada', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);

    expect(await cenario.consultarPadraoDeManejoDaFazenda(PEDIDO)).toEqual({
      ok: true,
      valor: {
        parametros: PADRAO_DO_NUCLEO.parametros,
        parametrosDoPadrao: PADRAO_DO_NUCLEO.parametros,
        tamanhoMaximoDeLote: PADRAO_DO_NUCLEO.tamanhoMaximoDeLote,
        curvasDeGanho: PADRAO_DO_NUCLEO.curvasDeGanho,
        versaoUsada: { tipo: 'parametros_manejo', numero: 1 },
        ajuste: null,
      },
    });
  });

  it('publicada a v2, o cálculo vivo já usa a v2 e o plano que usou a v1 a encontra igual', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);
    const doPlano = await cenario.consultarPadraoDeManejoDaFazenda(PEDIDO);
    await cenario.editarPadraoDeManejo({ usuario: DIRETORIA_TECNICA, padrao: padraoComConsumo(0.022) });
    await cenario.publicarPadrao(PUBLICACAO);

    const vivo = await cenario.consultarPadraoDeManejoDaFazenda(PEDIDO);

    if (!vivo.ok || !doPlano.ok) throw new Error('consulta falhou');
    expect(vivo.valor.versaoUsada).toEqual({ tipo: 'parametros_manejo', numero: 2 });
    expect(vivo.valor.parametros.consumoDoPesoVivo).toBe(0.022);
    const usadaPeloPlano = cenario.padroes
      .documento()
      ?.versoes.find(({ numero }) => numero === doPlano.valor.versaoUsada.numero);
    expect(usadaPeloPlano?.conteudo.parametros).toEqual(doPlano.valor.parametros);
  });
});

describe('D-048 · D-916 · o ajuste local da fazenda vale sobre o padrão vigente', () => {
  it('só os campos ajustados mudam e o ajuste vem junto com o autor', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);
    await cenario.ajustarPadraoDaFazenda({ ...PEDIDO, ajuste: AJUSTE_DA_OFERTA });

    const consultado = await cenario.consultarPadraoDeManejoDaFazenda(PEDIDO);

    expect(consultado).toMatchObject({
      ok: true,
      valor: {
        parametros: { ...PADRAO_DO_NUCLEO.parametros, ...AJUSTE_DA_OFERTA.valores },
        parametrosDoPadrao: PADRAO_DO_NUCLEO.parametros,
        versaoUsada: { tipo: 'parametros_manejo', numero: 1 },
        ajuste: { ajuste: AJUSTE_DA_OFERTA, autorId: CONSULTOR.id, registradoEm: instanteDeTeste(AGORA) },
      },
    });
  });

  it('a v2 do padrão muda o consumo e o ajuste da oferta continua', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);
    await cenario.ajustarPadraoDaFazenda({ ...PEDIDO, ajuste: AJUSTE_DA_OFERTA });
    await cenario.editarPadraoDeManejo({ usuario: DIRETORIA_TECNICA, padrao: padraoComConsumo(0.022) });
    await cenario.publicarPadrao(PUBLICACAO);

    const consultado = await cenario.consultarPadraoDeManejoDaFazenda(PEDIDO);

    expect(consultado.ok && consultado.valor.parametros).toEqual({
      ...PADRAO_DO_NUCLEO.parametros,
      ...AJUSTE_DA_OFERTA.valores,
      consumoDoPesoVivo: 0.022,
    });
  });

  it('o ajuste de uma fazenda não vale para outra', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);
    await cenario.ajustarPadraoDaFazenda({ ...PEDIDO, ajuste: AJUSTE_DA_OFERTA });
    const deOutraCarteira = {
      ...CONSULTOR,
      vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA_DE_OUTRA_CARTEIRA }],
    } as const;

    const consultado = await cenario.consultarPadraoDeManejoDaFazenda({
      usuario: deOutraCarteira,
      fazendaId: FAZENDA_DE_OUTRA_CARTEIRA,
    });

    expect(consultado.ok && consultado.valor.ajuste).toBeNull();
  });
});

describe('consultar o padrão de manejo da fazenda: recusas e falhas', () => {
  it('recusa antes de o padrão ter versão publicada', async () => {
    const cenario = montarCenarioDosPadroes();

    expect(await cenario.consultarPadraoDeManejoDaFazenda(PEDIDO)).toEqual({
      ok: false,
      erro: { codigo: 'padrao_sem_versao_publicada' },
    });
  });

  it('recusa quem não tem vínculo com a fazenda', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);

    expect(await cenario.consultarPadraoDeManejoDaFazenda({ ...PEDIDO, fazendaId: FAZENDA_DE_OUTRA_CARTEIRA })).toEqual(
      {
        ok: false,
        erro: { codigo: 'sem_vinculo_com_a_fazenda', acao: 'ver_a_fazenda', fazendaId: FAZENDA_DE_OUTRA_CARTEIRA },
      },
    );
  });

  it('devolve a falha de conexão ao ler os ajustes', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);
    cenario.ajustes.falharAoLer({ codigo: 'sem_conexao' });

    expect(await cenario.consultarPadraoDeManejoDaFazenda(PEDIDO)).toEqual({
      ok: false,
      erro: { codigo: 'sem_conexao' },
    });
  });

  it('devolve a falha de conexão ao ler o padrão', async () => {
    const cenario = montarCenarioDosPadroes();
    await publicarPadraoDoNucleo(cenario);
    cenario.padroes.falharAoLer({ codigo: 'sem_conexao' });

    expect(await cenario.consultarPadraoDeManejoDaFazenda(PEDIDO)).toEqual({
      ok: false,
      erro: { codigo: 'sem_conexao' },
    });
  });
});
