import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao } from '@central/contratos';
import { esquemaDaRespostaDaGestao } from '../_compartilhado/gestao.ts';
import { montarGestaoEmMemoria } from '../_compartilhado/testes/gestaoEmMemoria.ts';
import { chamarFuncao, CONSULTOR_DA_FAZENDA } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirComentarAcao } from './comentarAcao.ts';

const ACAO = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const COMENTARIO = '0190f3a2-7c4e-7a10-9b1d-00000000c4b1';
const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000c4b2';
const esquema = esquemaDeRespostaDaFuncao(esquemaDaRespostaDaGestao);

function pedido(texto = 'Combinado com o capataz.') {
  return {
    chave: CHAVE,
    id: COMENTARIO,
    comando: { tipo: 'criar', comentario: { id: COMENTARIO, acaoId: ACAO, texto } },
  };
}

function montar() {
  const cenario = montarGestaoEmMemoria(CONSULTOR_DA_FAZENDA);
  return { ...cenario, funcao: definirComentarAcao(cenario.servidor) };
}

Deno.test('comentar-acao grava autor e hora e recusa o que o domínio barra', async (t) => {
  await t.step('quem pode grava: 200 com a versão 1', async () => {
    const { status, corpo } = await chamarFuncao(montar().funcao, pedido());
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: COMENTARIO, versao: 1 } });
    assert.equal(esquema.safeParse(corpo).success, true);
  });

  await t.step('D-184 · texto em branco não passa do contrato: 400', async () => {
    const { status } = await chamarFuncao(montar().funcao, pedido('   '));
    assert.equal(status, 400);
  });

  await t.step('sem sessão: 401; entrada fora do formato: 400', async () => {
    assert.equal((await chamarFuncao(montar().funcao, pedido(), '')).status, 401);
    const foraDoFormato = {
      chave: CHAVE,
      id: COMENTARIO,
      comando: { tipo: 'criar', comentario: { id: COMENTARIO, acaoId: ACAO } },
    };
    assert.equal((await chamarFuncao(montar().funcao, foraDoFormato)).status, 400);
  });

  await t.step('a mesma chave duas vezes não grava outro comentário', async () => {
    const cenario = montar();
    assert.equal((await chamarFuncao(cenario.funcao, pedido())).status, 200);
    assert.equal((await chamarFuncao(cenario.funcao, pedido())).status, 200);
    const lido = await cenario.repositorios.comentarios.ler(COMENTARIO);
    assert.equal(lido.ok && lido.valor?.versao, 1);
    assert.equal(lido.ok && lido.valor?.texto, 'Combinado com o capataz.');
    assert.equal(lido.ok && typeof lido.valor?.autorId, 'string');
    assert.equal(lido.ok && lido.valor?.criadoEm !== '', true);
  });
});
