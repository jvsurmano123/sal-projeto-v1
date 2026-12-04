import assert from 'node:assert/strict';
import type { FatoDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO, lancamentoDeTeste, usuarioDoCampo } from '@central/dominio/testes';
import { montarServidorDoCampoEmMemoria } from '../_compartilhado/testes/campoEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirDecidirLancamento } from './decidirLancamento.ts';

const VENDA: FatoDoCampo = {
  tipo: 'venda',
  payload: {
    loteId: IDS_DO_CAMPO.loteGarrotes,
    linhas: [{ composicaoId: IDS_DO_CAMPO.linhaGarrotes, cabecas: 10 }],
    pesoVivoKg: null,
    gta: null,
  },
};

async function comVendaPendente() {
  const montado = montarServidorDoCampoEmMemoria('admin');
  const lancamento = lancamentoDeTeste(VENDA);
  const comando = { usuario: usuarioDoCampo('capataz'), aparelhoId: 'celular-a', lancamento };
  await montado.servidor.registrarLancamento(comando);
  const pedido = { fazendaId: IDS_DO_CAMPO.fazenda, eventoId: lancamento.id, decisao: 'aprovado', motivo: null };
  return { ...montado, pedido, funcao: definirDecidirLancamento(montado.servidor) };
}

Deno.test('D-055 · decidir-lancamento', async (t) => {
  await t.step('o admin aprova a venda e as cabeças saem do lote', async () => {
    const { funcao, pedido, lancamentos } = await comVendaPendente();
    const { status, corpo } = await chamarFuncao(funcao, pedido);
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { eventoId: pedido.eventoId, situacao: 'aceito' } });
    const lote = lancamentos.pacoteAtual().lotes.find(({ id }) => id === IDS_DO_CAMPO.loteGarrotes);
    assert.equal(lote?.composicao[0]?.cabecas, 90);
  });

  await t.step('quem não aprova recebe 403 e a rejeição sem motivo recebe 422', async () => {
    const { funcao, pedido, trocarPerfil } = await comVendaPendente();
    assert.equal((await chamarFuncao(funcao, { ...pedido, decisao: 'rejeitado' })).status, 422);
    trocarPerfil('capataz');
    assert.equal((await chamarFuncao(funcao, pedido)).status, 403);
  });

  await t.step('D-055 · o gerente não aprova compra, venda e abate do campo', async () => {
    const { funcao, pedido, trocarPerfil } = await comVendaPendente();
    trocarPerfil('gerente');
    assert.equal((await chamarFuncao(funcao, pedido)).status, 403);
  });
});
