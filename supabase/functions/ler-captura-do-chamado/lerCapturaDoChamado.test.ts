import assert from 'node:assert/strict';
import { falha, sucesso } from '@central/dominio';
import { montarChamadosEmMemoria } from '../_compartilhado/testes/chamadosEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirLerCapturaDoChamado } from './lerCapturaDoChamado.ts';

const CHAMADO = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';
const URL_ASSINADA = 'https://projeto.supabase.co/storage/v1/object/sign/anexos/chamado/captura.jpg';

Deno.test('D-999 · ler-captura-do-chamado devolve a URL assinada pelo servidor', async (t) => {
  await t.step('leva o usuário logado e devolve a URL', async () => {
    const { servidor, chamadas } = montarChamadosEmMemoria({
      lerCaptura: () => Promise.resolve(sucesso({ url: URL_ASSINADA })),
    });
    const { status, corpo } = await chamarFuncao(definirLerCapturaDoChamado(servidor), { chamadoId: CHAMADO });
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { url: URL_ASSINADA } });
    assert.deepEqual(chamadas.capturas, [{ usuarioId: '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70', chamadoId: CHAMADO }]);
  });

  await t.step('chamado sem captura devolve url nula', async () => {
    const { servidor } = montarChamadosEmMemoria({ lerCaptura: () => Promise.resolve(sucesso({ url: null })) });
    const { corpo } = await chamarFuncao(definirLerCapturaDoChamado(servidor), { chamadoId: CHAMADO });
    assert.deepEqual(corpo, { ok: true, dados: { url: null } });
  });

  await t.step('quem não é o autor nem o suporte: 403; sem sessão: 401; id inválido: 400', async () => {
    const { servidor } = montarChamadosEmMemoria({
      lerCaptura: () => Promise.resolve(falha({ codigo: 'chamado_de_outra_pessoa' })),
    });
    const funcao = definirLerCapturaDoChamado(servidor);
    assert.equal((await chamarFuncao(funcao, { chamadoId: CHAMADO })).status, 403);
    assert.equal((await chamarFuncao(funcao, { chamadoId: CHAMADO }, '')).status, 401);
    assert.equal((await chamarFuncao(funcao, { chamadoId: 'x' })).status, 400);
  });
});
