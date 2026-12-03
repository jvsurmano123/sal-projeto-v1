import assert from 'node:assert/strict';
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
  PASTO_COM_GARROTES,
  PASTO_VAZIO,
} from '../_compartilhado/testes/pastosEmMemoria.ts';
import { definirInativarPastos } from './inativarPastos.ts';

const PEDIDO = { fazendaId: FAZENDA_DA_CARTEIRA, pastoIds: [PASTO_VAZIO] };

function montar(perfil: PerfilDeTeste = CONSULTOR_DA_FAZENDA) {
  const cenario = montarServidorDosPastosEmMemoria(perfil);
  return { ...cenario, funcao: definirInativarPastos(cenario.servidor) };
}

Deno.test('D-820 · ENG-103 · inativar-pastos tira pastos vazios das contas', async (t) => {
  await t.step('consultor inativa o pasto vazio: 200', async () => {
    const { funcao, nomes } = montar();

    assert.equal((await chamarFuncao(funcao, PEDIDO)).status, 200);
    assert.deepEqual(await nomes(), ['Angico']);
  });

  await t.step('pasto com animais é recusado e nenhum é inativado: 422 pasto_com_animais', async () => {
    const { funcao, nomes } = montar();

    const { status, corpo } = await chamarFuncao(funcao, { ...PEDIDO, pastoIds: [PASTO_VAZIO, PASTO_COM_GARROTES] });

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'pasto_com_animais' }] });
    assert.deepEqual(await nomes(), ['Aroeira', 'Angico']);
  });

  await t.step('lista vazia: 422 nenhum_pasto_selecionado', async () => {
    const { funcao } = montar();

    assert.equal((await chamarFuncao(funcao, { ...PEDIDO, pastoIds: [] })).status, 422);
  });

  for (const [nome, perfil, fazendaId] of [
    ['gerente', GERENTE_DA_FAZENDA, FAZENDA_DA_CARTEIRA],
    ['consultor de outra fazenda', CONSULTOR_DA_FAZENDA, FAZENDA_DE_OUTRA_CARTEIRA],
  ] as const satisfies ReadonlyArray<readonly [string, PerfilDeTeste, string]>) {
    await t.step(`D-714 · ${nome} é negado com 403`, async () => {
      const { funcao, nomes } = montar(perfil);

      assert.equal((await chamarFuncao(funcao, { ...PEDIDO, fazendaId })).status, 403);
      assert.deepEqual(await nomes(), ['Aroeira', 'Angico']);
    });
  }
});
