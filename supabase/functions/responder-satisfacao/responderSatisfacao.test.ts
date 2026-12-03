import assert from 'node:assert/strict';
import { montarGestaoEmMemoria } from '../_compartilhado/testes/gestaoEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  GERENTE_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirResponderSatisfacao } from './responderSatisfacao.ts';

const ID = '0190f3a2-7c4e-7a10-9b1d-0000000005a1';
const CHAVE = '0190f3a2-7c4e-7a10-9b1d-0000000005c1';
const OUTRA_CHAVE = '0190f3a2-7c4e-7a10-9b1d-0000000005c2';
const DONO: PerfilDeTeste = {
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_DA_CARTEIRA, perfil: 'admin', retiros: [] }],
  equipeMaxima: [],
};
const GESTOR: PerfilDeTeste = {
  vinculos: [{ papel: 'gestor_regiao', fazendaId: FAZENDA_DA_CARTEIRA }],
  equipeMaxima: ['gestor'],
};

function pedido(nota = 9, fazendaId = FAZENDA_DA_CARTEIRA) {
  return {
    chave: CHAVE,
    id: ID,
    comando: { tipo: 'responder', resposta: { id: ID, fazendaId, nota, comentario: 'Atende bem' } },
  };
}

function funcao(perfil: PerfilDeTeste = DONO) {
  return definirResponderSatisfacao(montarGestaoEmMemoria(perfil).servidor);
}

Deno.test('responder-satisfacao grava o NPS do dono e recusa o resto (D-641, D-642)', async (t) => {
  await t.step('dono e gerente gravam: 200 com a versão 1', async () => {
    assert.deepEqual((await chamarFuncao(funcao(), pedido())).corpo, { ok: true, dados: { id: ID, versao: 1 } });
    assert.equal((await chamarFuncao(funcao(GERENTE_DA_FAZENDA), pedido())).status, 200);
  });

  await t.step('consultor e gestor não respondem pelo cliente: 403', async () => {
    assert.equal((await chamarFuncao(funcao(CONSULTOR_DA_FAZENDA), pedido())).status, 403);
    assert.equal((await chamarFuncao(funcao(GESTOR), pedido())).status, 403);
    assert.equal((await chamarFuncao(funcao(), pedido(9, FAZENDA_DE_OUTRA_CARTEIRA))).status, 403);
  });

  await t.step('nota fora de 0 a 10 e sem sessão são recusadas', async () => {
    assert.equal((await chamarFuncao(funcao(), pedido(11))).status, 400);
    assert.equal((await chamarFuncao(funcao(), pedido(), '')).status, 401);
  });

  await t.step('ENG-090 · repetir a chave devolve o mesmo; a resposta gravada não muda', async () => {
    const umaFuncao = funcao();
    const primeira = await chamarFuncao(umaFuncao, pedido());
    assert.deepEqual((await chamarFuncao(umaFuncao, pedido())).corpo, primeira.corpo);
    const outra = await chamarFuncao(umaFuncao, { ...pedido(3), chave: OUTRA_CHAVE });
    assert.equal(outra.status, 422);
  });
});
