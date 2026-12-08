import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDoAparelhoRegistrado } from '@central/contratos';
import { montarServidorDoCampoEmMemoria } from '../_compartilhado/testes/campoEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirRegistrarAparelho } from './registrarAparelho.ts';

const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoAparelhoRegistrado);

Deno.test('D-987 · registrar o aparelho da pessoa para a fila de outro autor', async (t) => {
  await t.step('o primeiro login grava o par e o segundo não duplica', async () => {
    const funcao = definirRegistrarAparelho(montarServidorDoCampoEmMemoria('capataz').servidor);
    const primeira = await chamarFuncao(funcao, { aparelhoId: 'celular-a' });
    assert.equal(primeira.status, 200);
    assert.deepEqual(esquemaDaResposta.parse(primeira.corpo), { ok: true, dados: { registros: 1 } });
    const segunda = await chamarFuncao(funcao, { aparelhoId: 'celular-a' });
    assert.deepEqual(esquemaDaResposta.parse(segunda.corpo), { ok: true, dados: { registros: 0 } });
  });

  await t.step('ENG-103 · aparelho vazio é 400 e sem sessão é 401', async () => {
    const funcao = definirRegistrarAparelho(montarServidorDoCampoEmMemoria('capataz').servidor);
    assert.equal((await chamarFuncao(funcao, { aparelhoId: '' })).status, 400);
    assert.equal((await chamarFuncao(funcao, { aparelhoId: 'celular-a' }, '')).status, 401);
  });
});
