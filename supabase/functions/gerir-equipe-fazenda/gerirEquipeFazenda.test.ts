import assert from 'node:assert/strict';
import { montarGestaoEmMemoria } from '../_compartilhado/testes/gestaoEmMemoria.ts';
import {
  chamarFuncao,
  FAZENDA_DA_CARTEIRA,
  GERENTE_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirGerirEquipeFazenda } from './gerirEquipeFazenda.ts';

const ID = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000c4a1';
const PEDIDO = {
  chave: CHAVE,
  id: ID,
  comando: { tipo: 'ajustar', perfil: 'suplementador', retiros: [], excecoes: [] },
};
const DONO: PerfilDeTeste = {
  equipeMaxima: [],
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA_DA_CARTEIRA, perfil: 'admin', retiros: [] }],
};

async function montar(perfil: PerfilDeTeste = DONO) {
  const cenario = montarGestaoEmMemoria(perfil);
  await cenario.repositorios.equipe.guardar({
    chave: ID,
    autorId: ID,
    versaoEsperada: 0,
    comando: {},
    registro: {
      id: ID,
      fazendaId: FAZENDA_DA_CARTEIRA,
      usuarioId: 'outra-pessoa',
      versao: 1,
      perfil: 'vaqueiro',
      retiros: [],
      excecoes: [],
      ativo: true,
    },
  });
  return definirGerirEquipeFazenda(cenario.servidor);
}

Deno.test('gerir-equipe-fazenda muda o registro que já existe', async (t) => {
  await t.step('quem pode grava: 200 com a versão 2', async () => {
    const { status, corpo } = await chamarFuncao(await montar(), PEDIDO);
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: ID, versao: 2 } });
  });

  await t.step('o gerente é recusado: 403', async () => {
    assert.equal((await chamarFuncao(await montar(GERENTE_DA_FAZENDA), PEDIDO)).status, 403);
  });

  await t.step('registro que não existe: 422', async () => {
    const { status, corpo } = await chamarFuncao(await montar(), { ...PEDIDO, id: CHAVE });
    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'registro_nao_encontrado' }] });
  });

  await t.step('sem sessão: 401', async () => {
    assert.equal((await chamarFuncao(await montar(), PEDIDO, '')).status, 401);
  });
});
