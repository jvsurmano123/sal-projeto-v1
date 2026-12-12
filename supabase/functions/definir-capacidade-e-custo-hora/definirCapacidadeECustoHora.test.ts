import assert from 'node:assert/strict';
import { falha, sucesso } from '@central/dominio';
import type {
  DefinicaoDaCapacidadeECustoHora,
  ServidorDaCapacidadeECustoHora,
} from '../_compartilhado/capacidadeECustoHora.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  DIRETORIA,
  GESTOR,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirCapacidadeECustoHora } from './definirCapacidadeECustoHora.ts';

const CONSULTOR = '0190f3a2-7c4e-7a10-9b1d-0000000013a1';
const CHAVE = '0190f3a2-7c4e-7a10-9b1d-0000000013c1';

function servidorEmMemoria(perfil: PerfilDeTeste, regiao: 'da_regiao' | 'fora_da_regiao' = 'da_regiao') {
  const gravadas: DefinicaoDaCapacidadeECustoHora[] = [];
  const servidor: ServidorDaCapacidadeECustoHora = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...perfil }),
    definir: (definicao) => {
      if (regiao === 'fora_da_regiao') return Promise.resolve(falha({ codigo: 'acao_fora_do_papel_na_equipe' }));
      gravadas.push(definicao);
      return Promise.resolve(
        sucesso({ id: definicao.consultorId, tipo: definicao.tipo, vigenteDesde: definicao.vigenteDesde }),
      );
    },
  };
  return { servidor, gravadas };
}

function pedido(tipo: 'capacidade' | 'custo_hora', valor = 140) {
  return { chave: CHAVE, id: CONSULTOR, comando: { tipo, valor, vigenteDesde: '2027-01-01' } };
}

Deno.test('definir-capacidade-e-custo-hora (D-638, D-640, D-1030)', async (t) => {
  await t.step('gestor define a capacidade-alvo do consultor da região', async () => {
    const { servidor, gravadas } = servidorEmMemoria(GESTOR);
    const resposta = await chamarFuncao(definirCapacidadeECustoHora(servidor), pedido('capacidade'));
    assert.equal(resposta.status, 200);
    assert.deepEqual(
      gravadas.map(({ consultorId, valor }) => [consultorId, valor]),
      [[CONSULTOR, 140]],
    );
  });

  await t.step('só a diretoria define o custo-hora: gestor recebe 403', async () => {
    const gestor = servidorEmMemoria(GESTOR);
    assert.equal(
      (await chamarFuncao(definirCapacidadeECustoHora(gestor.servidor), pedido('custo_hora', 90))).status,
      403,
    );
    assert.equal(gestor.gravadas.length, 0);
    const diretoria = servidorEmMemoria(DIRETORIA);
    assert.equal(
      (await chamarFuncao(definirCapacidadeECustoHora(diretoria.servidor), pedido('custo_hora', 90))).status,
      200,
    );
  });

  await t.step('consultor não define nada: 403', async () => {
    const { servidor } = servidorEmMemoria(CONSULTOR_DA_FAZENDA);
    assert.equal((await chamarFuncao(definirCapacidadeECustoHora(servidor), pedido('capacidade'))).status, 403);
  });

  await t.step('consultor de outra região, recusado pelo banco: 403', async () => {
    const { servidor } = servidorEmMemoria(GESTOR, 'fora_da_regiao');
    assert.equal((await chamarFuncao(definirCapacidadeECustoHora(servidor), pedido('capacidade'))).status, 403);
  });

  await t.step('capacidade acima de 400 h é recusada; entrada fora do formato dá 400', async () => {
    const { servidor } = servidorEmMemoria(GESTOR);
    assert.equal((await chamarFuncao(definirCapacidadeECustoHora(servidor), pedido('capacidade', 401))).status, 422);
    const invalido = { chave: CHAVE, id: 'x', comando: { tipo: 'capacidade', valor: 1, vigenteDesde: '2027-01-01' } };
    assert.equal((await chamarFuncao(definirCapacidadeECustoHora(servidor), invalido)).status, 400);
  });
});
