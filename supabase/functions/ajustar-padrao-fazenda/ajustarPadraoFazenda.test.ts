import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDoAjusteDaFazendaRegistrado } from '@central/contratos';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  DIRETORIA_TECNICA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  FUSO_DA_MAXIMA,
  GERENTE_DA_FAZENDA,
  GESTOR,
  montarServidorDosPadroesEmMemoria,
  PADRAO_DO_NUCLEO,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirEditarPadrao } from '../editar-padrao/editarPadrao.ts';
import { definirPublicarPadrao } from '../publicar-padrao/publicarPadrao.ts';
import { definirAjustarPadraoFazenda } from './ajustarPadraoFazenda.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoAjusteDaFazendaRegistrado);

const AJUSTE_DA_SECA = {
  justificativa: 'Seca mais longa no Pantanal, o capim acaba antes',
  valores: { ofertaDeForragemNaSeca: 0.06, consumoDoPesoVivo: 0.03 },
};

async function padraoPublicadoComo(perfil: PerfilDeTeste) {
  const cenario = montarServidorDosPadroesEmMemoria(DIRETORIA_TECNICA);
  await chamarFuncao(definirEditarPadrao(cenario.servidor), { padrao: PADRAO_DO_NUCLEO });
  await chamarFuncao(definirPublicarPadrao(cenario.servidor), { fuso: FUSO_DA_MAXIMA });
  cenario.trocarPerfil(perfil);
  return { ...cenario, ajustar: definirAjustarPadraoFazenda(cenario.servidor) };
}

Deno.test('D-048 · ENG-103 · #344 · ajustar-padrao-fazenda grava o ajuste local com justificativa', async (t) => {
  await t.step('consultor com vínculo ajusta: 200 com o ajuste registrado, o autor e o instante', async () => {
    const { ajustar, ajustes } = await padraoPublicadoComo(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(ajustar, { fazendaId: FAZENDA_DA_CARTEIRA, ajuste: AJUSTE_DA_SECA });

    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: {
        fazendaId: FAZENDA_DA_CARTEIRA,
        justificativa: AJUSTE_DA_SECA.justificativa,
        valores: AJUSTE_DA_SECA.valores,
        autorId: USUARIO_DE_TESTE.id,
        registradoEm: '2027-01-10T16:00:00.000Z',
      },
    });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.deepEqual(ajustes.ajuste(FAZENDA_DA_CARTEIRA)?.ajuste, AJUSTE_DA_SECA);
  });

  await t.step('D-048 · consultor sem vínculo com a fazenda: 403 sem_vinculo_com_a_fazenda', async () => {
    const { ajustar, ajustes } = await padraoPublicadoComo(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(ajustar, {
      fazendaId: FAZENDA_DE_OUTRA_CARTEIRA,
      ajuste: AJUSTE_DA_SECA,
    });

    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sem_vinculo_com_a_fazenda' }] });
    assert.equal(ajustes.ajuste(FAZENDA_DE_OUTRA_CARTEIRA), undefined);
  });

  for (const [nome, perfil, codigo] of [
    ['gerente da fazenda', GERENTE_DA_FAZENDA, 'acao_fora_do_perfil'],
    ['diretoria técnica sem vínculo', DIRETORIA_TECNICA, 'sem_vinculo_com_a_fazenda'],
    ['gestor sem vínculo', GESTOR, 'sem_vinculo_com_a_fazenda'],
  ] as const satisfies ReadonlyArray<readonly [string, PerfilDeTeste, string]>) {
    await t.step(`D-048 · ${nome} não ajusta a fazenda: 403 ${codigo}`, async () => {
      const { ajustar, ajustes } = await padraoPublicadoComo(perfil);

      const { status, corpo } = await chamarFuncao(ajustar, { fazendaId: FAZENDA_DA_CARTEIRA, ajuste: AJUSTE_DA_SECA });

      assert.equal(status, 403);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo }] });
      assert.equal(ajustes.ajuste(FAZENDA_DA_CARTEIRA), undefined);
    });
  }

  await t.step('D-048 · sem justificativa ou com campo que não se ajusta: 400 em cada campo', async () => {
    const { ajustar } = await padraoPublicadoComo(CONSULTOR_DA_FAZENDA);
    const ajuste = { justificativa: '   ', valores: { materiaSecaDaSilagem: 0.3 } };

    const { status, corpo } = await chamarFuncao(ajustar, { fazendaId: 'fazenda-pantanal', ajuste });

    assert.equal(status, 400);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [
        { codigo: 'campo_invalido', campo: 'fazendaId', detalhe: 'invalid_format' },
        { codigo: 'campo_invalido', campo: 'ajuste.justificativa', detalhe: 'too_small' },
        { codigo: 'campo_invalido', campo: 'ajuste.valores', detalhe: 'unrecognized_keys' },
      ],
    });
  });

  await t.step('D-048 · ajuste sem nenhum valor: 422 ajuste_local_sem_valor', async () => {
    const { ajustar } = await padraoPublicadoComo(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(ajustar, {
      fazendaId: FAZENDA_DA_CARTEIRA,
      ajuste: { justificativa: AJUSTE_DA_SECA.justificativa, valores: {} },
    });

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'ajuste_local_sem_valor' }] });
  });

  await t.step('D-916 · ajuste que deixa o parâmetro fora da regra: 422 com o campo', async () => {
    const { ajustar, ajustes } = await padraoPublicadoComo(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(ajustar, {
      fazendaId: FAZENDA_DA_CARTEIRA,
      ajuste: { justificativa: AJUSTE_DA_SECA.justificativa, valores: { consumoDoPesoVivo: 2 } },
    });

    assert.equal(status, 422);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'parametro_de_manejo_invalido', campo: 'consumoDoPesoVivo' }],
    });
    assert.equal(ajustes.ajuste(FAZENDA_DA_CARTEIRA), undefined);
  });

  await t.step('sem padrão publicado: 422 padrao_sem_versao_publicada', async () => {
    const cenario = montarServidorDosPadroesEmMemoria(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(definirAjustarPadraoFazenda(cenario.servidor), {
      fazendaId: FAZENDA_DA_CARTEIRA,
      ajuste: AJUSTE_DA_SECA,
    });

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'padrao_sem_versao_publicada' }] });
  });

  await t.step('ENG-090 · repetir o mesmo ajuste devolve a mesma resposta', async () => {
    const { ajustar } = await padraoPublicadoComo(CONSULTOR_DA_FAZENDA);
    const pedido = { fazendaId: FAZENDA_DA_CARTEIRA, ajuste: AJUSTE_DA_SECA };

    const primeira = await chamarFuncao(ajustar, pedido);
    const segunda = await chamarFuncao(ajustar, pedido);

    assert.deepEqual(segunda.corpo, primeira.corpo);
  });

  await t.step('sem sessão: 401 e nada gravado', async () => {
    const { ajustar, ajustes } = await padraoPublicadoComo(CONSULTOR_DA_FAZENDA);

    const { status } = await chamarFuncao(ajustar, { fazendaId: FAZENDA_DA_CARTEIRA, ajuste: AJUSTE_DA_SECA }, '');

    assert.equal(status, 401);
    assert.equal(ajustes.ajuste(FAZENDA_DA_CARTEIRA), undefined);
  });
});
