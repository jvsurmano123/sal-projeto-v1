import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDoPastoGuardado } from '@central/contratos';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  GERENTE_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import {
  montarServidorDosPastosEmMemoria,
  PASTO_NOVO,
  PASTO_VAZIO,
  RETIRO,
} from '../_compartilhado/testes/pastosEmMemoria.ts';
import { definirGuardarPasto } from './guardarPasto.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoPastoGuardado);

const CADASTRO = {
  modo: 'cadastrar',
  pastoId: PASTO_NOVO,
  fazendaId: FAZENDA_DA_CARTEIRA,
  retiroId: RETIRO,
  nome: ' Ipê ',
  areaFormada: 32.5,
  areaCalculadaHa: null,
  valeACalculada: false,
};

function montar(perfil: PerfilDeTeste = CONSULTOR_DA_FAZENDA) {
  const cenario = montarServidorDosPastosEmMemoria(perfil);
  return { ...cenario, funcao: definirGuardarPasto(cenario.servidor) };
}

Deno.test('D-820 · ENG-103 · guardar-pasto cadastra e altera pasto da fazenda', async (t) => {
  await t.step('consultor com vínculo cadastra: 200 com o nome aparado e o id enviado', async () => {
    const { funcao, nomes } = montar();

    const { status, corpo } = await chamarFuncao(funcao, CADASTRO);

    assert.equal(status, 200);
    const dados = esquemaDaResposta.parse(corpo);
    assert.ok(dados.ok);
    assert.equal(dados.dados.pastoId, PASTO_NOVO);
    assert.equal(dados.dados.nome, 'Ipê');
    assert.deepEqual(await nomes(), ['Aroeira', 'Angico', 'Ipê']);
  });

  await t.step('D-204 · o pasto do polígono grava a calculada e a marca como vigente', async () => {
    const { funcao } = montar();

    const { status, corpo } = await chamarFuncao(funcao, {
      ...CADASTRO,
      areaFormada: 118.5,
      areaCalculadaHa: 118.5,
      valeACalculada: true,
    });

    assert.equal(status, 200);
    const dados = esquemaDaResposta.parse(corpo);
    assert.ok(dados.ok);
    assert.equal(dados.dados.areaCalculada, 118.5);
    assert.equal(dados.dados.valeACalculada, true);
  });

  await t.step('ENG-090 · repetir o cadastro com o mesmo id não duplica', async () => {
    const { funcao, nomes } = montar();

    await chamarFuncao(funcao, CADASTRO);
    const { status } = await chamarFuncao(funcao, CADASTRO);

    assert.equal(status, 200);
    assert.deepEqual(await nomes(), ['Aroeira', 'Angico', 'Ipê']);
  });

  await t.step('consultor altera o nome do pasto existente', async () => {
    const { funcao, nomes } = montar();

    const { status } = await chamarFuncao(funcao, {
      ...CADASTRO,
      modo: 'alterar',
      pastoId: PASTO_VAZIO,
      nome: 'Aroeira nova',
    });

    assert.equal(status, 200);
    assert.deepEqual(await nomes(), ['Aroeira nova', 'Angico']);
  });

  for (const [nome, perfil, fazendaId] of [
    ['gerente', GERENTE_DA_FAZENDA, FAZENDA_DA_CARTEIRA],
    ['consultor de outra fazenda', CONSULTOR_DA_FAZENDA, FAZENDA_DE_OUTRA_CARTEIRA],
  ] as const satisfies ReadonlyArray<readonly [string, PerfilDeTeste, string]>) {
    await t.step(`D-714 · ${nome} é negado com 403 e nada muda`, async () => {
      const { funcao, nomes } = montar(perfil);

      const { status } = await chamarFuncao(funcao, { ...CADASTRO, fazendaId });

      assert.equal(status, 403);
      assert.deepEqual(await nomes(), ['Aroeira', 'Angico']);
    });
  }

  for (const [nome, mudanca, codigo] of [
    ['nome repetido', { nome: 'ANGICO' }, 'nome_do_pasto_repetido'],
    ['retiro desconhecido', { retiroId: PASTO_VAZIO }, 'retiro_desconhecido'],
    ['área zero', { areaFormada: 0 }, 'area_formada_invalida'],
    ['pasto que não existe na alteração', { modo: 'alterar' }, 'pasto_nao_encontrado'],
  ] as const) {
    await t.step(`${nome}: 422 ${codigo}`, async () => {
      const { funcao, nomes } = montar();

      const { status, corpo } = await chamarFuncao(funcao, { ...CADASTRO, ...mudanca });

      assert.equal(status, 422);
      assert.equal(JSON.stringify(corpo).includes(codigo), true);
      assert.deepEqual(await nomes(), ['Aroeira', 'Angico']);
    });
  }

  await t.step('sem sessão: 401', async () => {
    const { funcao } = montar();

    assert.equal((await chamarFuncao(funcao, CADASTRO, '')).status, 401);
  });
});
