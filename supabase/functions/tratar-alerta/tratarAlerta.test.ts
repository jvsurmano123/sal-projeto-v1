import assert from 'node:assert/strict';
import { montarGestaoEmMemoria } from '../_compartilhado/testes/gestaoEmMemoria.ts';
import {
  AGORA,
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  GERENTE_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirTratarAlerta } from './tratarAlerta.ts';

const ID = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000c4a1';
const PEDIDO = { chave: CHAVE, id: ID, comando: { tipo: 'tratar', justificativa: 'Raio na noite' } };

async function montar(perfil: PerfilDeTeste = CONSULTOR_DA_FAZENDA) {
  const cenario = montarGestaoEmMemoria(perfil);
  await cenario.repositorios.alertas.guardar({
    chave: ID,
    autorId: ID,
    versaoEsperada: 0,
    comando: {},
    registro: {
      id: ID,
      fazendaId: FAZENDA_DA_CARTEIRA,
      versao: 1,
      tipo: 'acao_vencida',
      gravidade: 'critico',
      titulo: 'Ação vencida',
      detalhe: '',
      abertoEm: AGORA,
      situacao: 'aberto',
      justificativa: null,
      tratadoPor: null,
      tratadoEm: null,
    },
  });
  return definirTratarAlerta(cenario.servidor);
}

Deno.test('tratar-alerta muda o registro que já existe', async (t) => {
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
