import assert from 'node:assert/strict';
import { z } from 'zod';
import { esquemaDeFalhaDaFuncao, esquemaDeRespostaDaFuncao } from '@central/contratos';
import {
  CABECALHOS_DE_CORS,
  falhaNaFuncao,
  responderFalha,
  responderPreflight,
  responderSucesso,
  statusDaFalha,
  type TipoDeFalha,
} from './resposta.ts';

const STATUS_ESPERADO: ReadonlyArray<readonly [TipoDeFalha, number]> = [
  ['entrada_invalida', 400],
  ['nao_autenticado', 401],
  ['sem_permissao', 403],
  ['metodo_nao_permitido', 405],
  ['conflito_de_versao', 409],
  ['regra', 422],
  ['defeito', 500],
];

Deno.test('ENG-156 · resposta padrão das Edge Functions', async (t) => {
  await t.step('cada tipo de falha tem o status HTTP coerente', () => {
    for (const [tipo, status] of STATUS_ESPERADO) assert.equal(statusDaFalha(tipo), status, tipo);
  });

  await t.step('sucesso é { ok: true, dados } com status 200, JSON e CORS', async () => {
    const resposta = responderSucesso({ versao: 3 });

    assert.equal(resposta.status, 200);
    assert.equal(resposta.headers.get('content-type'), 'application/json; charset=utf-8');
    assert.equal(resposta.headers.get('access-control-allow-origin'), '*');
    const corpo: unknown = await resposta.json();
    assert.deepEqual(corpo, { ok: true, dados: { versao: 3 } });
    assert.equal(esquemaDeRespostaDaFuncao(z.object({ versao: z.number() })).safeParse(corpo).success, true);
  });

  await t.step('falha é { ok: false, erros: [{ codigo, campo?, detalhe? }] } com o status do tipo', async () => {
    const resposta = responderFalha(
      falhaNaFuncao('regra', { codigo: 'acima_do_maximo', campo: 'sacos', detalhe: 'max_600' }, { codigo: 'outro' }),
    );

    assert.equal(resposta.status, 422);
    const corpo: unknown = await resposta.json();
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'acima_do_maximo', campo: 'sacos', detalhe: 'max_600' }, { codigo: 'outro' }],
    });
    assert.equal(esquemaDeFalhaDaFuncao.safeParse(corpo).success, true);
  });

  await t.step('preflight do navegador recebe 204 sem corpo e com os cabeçalhos de CORS', async () => {
    const resposta = responderPreflight();

    assert.equal(resposta.status, 204);
    assert.equal(await resposta.text(), '');
    for (const [nome, valor] of Object.entries(CABECALHOS_DE_CORS)) assert.equal(resposta.headers.get(nome), valor);
  });
});

Deno.test('ENG-156 · o esquema da resposta em @central/contratos recusa formato fora do padrão', async (t) => {
  const esquema = esquemaDeRespostaDaFuncao(z.object({ versao: z.number() }));

  await t.step('recusa falha sem erros, erro sem código e campo a mais', () => {
    assert.equal(esquema.safeParse({ ok: false, erros: [] }).success, false);
    assert.equal(esquema.safeParse({ ok: false, erros: [{ codigo: '' }] }).success, false);
    assert.equal(esquema.safeParse({ ok: false, erros: [{ codigo: 'x', pilha: 'at f()' }] }).success, false);
    assert.equal(esquema.safeParse({ ok: true, dados: { versao: 1 }, erros: [] }).success, false);
  });

  await t.step('recusa sucesso com dados fora do esquema da função', () => {
    assert.equal(esquema.safeParse({ ok: true, dados: { versao: 'três' } }).success, false);
  });
});
