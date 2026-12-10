import assert from 'node:assert/strict';
import { esquemaDaAreaIntegradaGravada, esquemaDeRespostaDaFuncao } from '@central/contratos';
import { CONSULTOR_SEM_VINCULO } from '../_compartilhado/testes/cadastroEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  GESTOR,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import {
  CHAVE,
  GRAVADA_EM,
  montarServidorDaPastagemExtraEmMemoria,
  OUTRA_CHAVE,
} from '../_compartilhado/testes/pastagemExtraEmMemoria.ts';
import { definirGuardarAreaIntegrada } from './guardarAreaIntegrada.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaAreaIntegradaGravada);

const MESES = [
  'pastejo',
  'pastejo',
  'lavoura',
  'lavoura',
  'lavoura',
  'livre',
  'livre',
  'pastejo',
  'pastejo',
  'pastejo',
  'pastejo',
  'livre',
] as const;

const AREA_INTEGRADA = {
  chave: CHAVE,
  fazendaId: FAZENDA_DA_CARTEIRA,
  nome: ' Área do pivô ',
  origem: 'própria',
  tipo: 'integração lavoura-pasto',
  areaHa: 30,
  kgMsPorHa: 3200,
  meses: [...MESES],
};

function montar(perfil: PerfilDeTeste) {
  const cenario = montarServidorDaPastagemExtraEmMemoria(perfil);
  return { ...cenario, funcao: definirGuardarAreaIntegrada(cenario.servidor) };
}

Deno.test('D-104 · ENG-103 · ENG-090 · guardar-area-integrada grava a área integrada da fazenda', async (t) => {
  await t.step('consultor com vínculo grava: 200 com a área, os meses e o instante', async () => {
    const { funcao, areasGuardadas } = montar(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, AREA_INTEGRADA);

    assert.equal(status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: {
        id: CHAVE,
        fazendaId: FAZENDA_DA_CARTEIRA,
        nome: 'Área do pivô',
        origem: 'própria',
        tipo: 'integração lavoura-pasto',
        areaHa: 30,
        kgMsPorHa: 3200,
        meses: [...MESES],
        gravadaEm: GRAVADA_EM,
      },
    });
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.equal(areasGuardadas().length, 1);
  });

  for (const [nome, perfil, fazendaId] of [
    ['gestor sem vínculo', GESTOR, FAZENDA_DA_CARTEIRA],
    ['consultor sem vínculo', CONSULTOR_SEM_VINCULO, FAZENDA_DA_CARTEIRA],
    ['consultor em fazenda de outra carteira', CONSULTOR_DA_FAZENDA, FAZENDA_DE_OUTRA_CARTEIRA],
  ] as const satisfies ReadonlyArray<readonly [string, PerfilDeTeste, string]>) {
    await t.step(`D-715 · ${nome} não grava a área integrada: 403 e nada gravado`, async () => {
      const { funcao, areasGuardadas } = montar(perfil);

      const { status, corpo } = await chamarFuncao(funcao, { ...AREA_INTEGRADA, fazendaId });

      assert.equal(status, 403);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'sem_vinculo_com_a_fazenda' }] });
      assert.deepEqual(areasGuardadas(), []);
    });
  }

  await t.step('D-104 · área zero: 400 com o campo e nada gravado', async () => {
    const { funcao, areasGuardadas } = montar(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, { ...AREA_INTEGRADA, areaHa: 0 });

    assert.equal(status, 400);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'campo_invalido', campo: 'areaHa', detalhe: 'too_small' }],
    });
    assert.deepEqual(areasGuardadas(), []);
  });

  await t.step('D-104 · meses em quantidade errada: 400 com o campo e nada gravado', async () => {
    const { funcao, areasGuardadas } = montar(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, { ...AREA_INTEGRADA, meses: MESES.slice(0, 2) });

    assert.equal(status, 400);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'campo_invalido', campo: 'meses', detalhe: 'too_small' }],
    });
    assert.deepEqual(areasGuardadas(), []);
  });

  await t.step('D-104 · mês fora de pastejo, lavoura e livre: 400 com o campo e nada gravado', async () => {
    const { funcao, areasGuardadas } = montar(CONSULTOR_DA_FAZENDA);

    const { status, corpo } = await chamarFuncao(funcao, {
      ...AREA_INTEGRADA,
      meses: ['pasto', ...MESES.slice(1)],
    });

    assert.equal(status, 400);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'campo_invalido', campo: 'meses.0', detalhe: 'invalid_value' }],
    });
    assert.deepEqual(areasGuardadas(), []);
  });

  await t.step('ENG-090 · repetir com a mesma chave devolve a mesma resposta e grava uma vez só', async () => {
    const { funcao, areasGuardadas } = montar(CONSULTOR_DA_FAZENDA);

    const primeira = await chamarFuncao(funcao, AREA_INTEGRADA);
    const segunda = await chamarFuncao(funcao, AREA_INTEGRADA);
    await chamarFuncao(funcao, { ...AREA_INTEGRADA, chave: OUTRA_CHAVE, nome: 'Área do retiro' });

    assert.deepEqual(segunda.corpo, primeira.corpo);
    assert.deepEqual(
      areasGuardadas().map(({ nome }) => nome),
      ['Área do pivô', 'Área do retiro'],
    );
  });

  await t.step('ENG-090 · a mesma chave com outra área: 409 chave_reutilizada e nada novo gravado', async () => {
    const { funcao, areasGuardadas } = montar(CONSULTOR_DA_FAZENDA);

    await chamarFuncao(funcao, AREA_INTEGRADA);
    const { status, corpo } = await chamarFuncao(funcao, { ...AREA_INTEGRADA, areaHa: 45 });

    assert.equal(status, 409);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'chave_reutilizada' }] });
    assert.deepEqual(
      areasGuardadas().map(({ areaHa }) => areaHa),
      [30],
    );
  });

  await t.step('sem sessão: 401 e nada gravado', async () => {
    const { funcao, areasGuardadas } = montar(CONSULTOR_DA_FAZENDA);

    const { status } = await chamarFuncao(funcao, AREA_INTEGRADA, '');

    assert.equal(status, 401);
    assert.deepEqual(areasGuardadas(), []);
  });
});
