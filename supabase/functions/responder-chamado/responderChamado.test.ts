import assert from 'node:assert/strict';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { montarChamadosEmMemoria } from '../_compartilhado/testes/chamadosEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirResponderChamado } from './responderChamado.ts';

const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000c0b1';
const CHAMADO = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';
const PEDIDO = { chave: CHAVE, chamadoId: CHAMADO, resposta: 'Corrigimos. Atualize o app.' };

function montar(resposta: Resultado<{ readonly id: string }, { readonly codigo: string }> = sucesso({ id: CHAMADO })) {
  const cenario = montarChamadosEmMemoria({ responder: () => Promise.resolve(resposta) });
  return { ...cenario, funcao: definirResponderChamado(cenario.servidor) };
}

Deno.test('D-999 · responder-chamado grava a resposta do suporte', async (t) => {
  await t.step('o suporte responde e o id volta', async () => {
    const { funcao, chamadas } = montar();
    const { status, corpo } = await chamarFuncao(funcao, PEDIDO);
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: CHAMADO } });
    assert.deepEqual(chamadas.respostas, [
      {
        usuarioId: '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70',
        chave: CHAVE,
        chamadoId: CHAMADO,
        resposta: PEDIDO.resposta,
      },
    ]);
  });

  await t.step('quem não é suporte: 403; já respondido: 409; não existe: 422', async () => {
    assert.equal((await chamarFuncao(montar(falha({ codigo: 'acao_fora_do_perfil' })).funcao, PEDIDO)).status, 403);
    assert.equal((await chamarFuncao(montar(falha({ codigo: 'chamado_ja_respondido' })).funcao, PEDIDO)).status, 409);
    assert.equal((await chamarFuncao(montar(falha({ codigo: 'chamado_nao_encontrado' })).funcao, PEDIDO)).status, 422);
  });

  await t.step('resposta vazia: 400; sem sessão: 401', async () => {
    const { funcao } = montar();
    assert.equal((await chamarFuncao(funcao, { ...PEDIDO, resposta: ' ' })).status, 400);
    assert.equal((await chamarFuncao(funcao, PEDIDO, '')).status, 401);
  });
});
