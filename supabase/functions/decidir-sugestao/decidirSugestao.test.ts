import assert from 'node:assert/strict';
import { sucesso } from '@central/dominio';
import type { ServidorDasSugestoes } from '../_compartilhado/adaptadores/sugestoesDoServidor.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirDecidirSugestao } from './decidirSugestao.ts';

const SUGESTAO = '0190f3a2-7c4e-7a10-9b1d-00000000e101';

function servidorQue(resposta: Awaited<ReturnType<ServidorDasSugestoes['decidir']>>): ServidorDasSugestoes {
  return { decidir: () => Promise.resolve(resposta) };
}

Deno.test('T-264 · decidir-sugestao', async (t) => {
  await t.step('grava o aceite e devolve id e versão', async () => {
    const funcao = definirDecidirSugestao(servidorQue(sucesso({ id: SUGESTAO, versao: 2 })));
    const { status, corpo } = await chamarFuncao(funcao, { sugestaoId: SUGESTAO, decisao: 'aceita', motivo: null });
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: SUGESTAO, versao: 2 } });
  });

  await t.step('sem permissão vira 403 e recusa vira 422', async () => {
    const semPermissao = definirDecidirSugestao(servidorQue({ ok: false, erro: { codigo: 'sem_permissao' } }));
    const recusada = definirDecidirSugestao(
      servidorQue({ ok: false, erro: { codigo: 'recusado', motivo: 'motivo_obrigatorio' } }),
    );
    const corpo = { sugestaoId: SUGESTAO, decisao: 'recusada', motivo: null };
    assert.equal((await chamarFuncao(semPermissao, corpo)).status, 403);
    assert.equal((await chamarFuncao(recusada, corpo)).status, 422);
  });
});
