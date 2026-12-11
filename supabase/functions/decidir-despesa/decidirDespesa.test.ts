import assert from 'node:assert/strict';
import {
  esquemaDaRespostaDaDecisaoDaDespesa,
  esquemaDeRespostaDaFuncao,
  type RespostaDaDecisaoDaDespesa,
} from '@central/contratos';
import { falha, sucesso, type Resultado } from '@central/dominio';
import { montarDespesasEmMemoria } from '../_compartilhado/testes/despesasEmMemoria.ts';
import { chamarFuncao } from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirDecidirDespesa } from './decidirDespesa.ts';

const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000e0b1';
const DESPESA = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const APROVAR = { chave: CHAVE, id: DESPESA, comando: { tipo: 'aprovar' } };
const RECUSAR = { chave: CHAVE, id: DESPESA, comando: { tipo: 'recusar', motivo: 'Falta o recibo' } };
const esquema = esquemaDeRespostaDaFuncao(esquemaDaRespostaDaDecisaoDaDespesa);

function montar(resposta: Resultado<RespostaDaDecisaoDaDespesa, { codigo: string }> = sucesso({ id: DESPESA })) {
  const cenario = montarDespesasEmMemoria({ decidir: () => Promise.resolve(resposta) });
  return { ...cenario, funcao: definirDecidirDespesa(cenario.servidor) };
}

Deno.test('T-303 · decidir-despesa aprova e recusa com motivo', async (t) => {
  await t.step('aprovar leva a decisão sem motivo e devolve o id', async () => {
    const { funcao, chamadas } = montar();
    const { status, corpo } = await chamarFuncao(funcao, APROVAR);
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: DESPESA } });
    assert.equal(esquema.safeParse(corpo).success, true);
    assert.deepEqual(chamadas.decisoes, [
      {
        usuarioId: '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70',
        chave: CHAVE,
        despesaId: DESPESA,
        decisao: 'aprovada',
        motivo: null,
      },
    ]);
  });

  await t.step('recusar leva o motivo junto', async () => {
    const { funcao, chamadas } = montar();
    assert.equal((await chamarFuncao(funcao, RECUSAR)).status, 200);
    assert.deepEqual(chamadas.decisoes, [
      {
        usuarioId: '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70',
        chave: CHAVE,
        despesaId: DESPESA,
        decisao: 'recusada',
        motivo: 'Falta o recibo',
      },
    ]);
  });

  await t.step('D-636 · quem não é o gestor da região é recusado: 403', async () => {
    const semPerfil = montar(falha({ codigo: 'acao_fora_do_perfil' }));
    const { status, corpo } = await chamarFuncao(semPerfil.funcao, APROVAR);
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_perfil' }] });
  });

  await t.step('despesa fora da situação enviada: 422; sem chave: 400; sem sessão: 401', async () => {
    const fora = montar(falha({ codigo: 'decisao_recusada' }));
    assert.equal((await chamarFuncao(fora.funcao, APROVAR)).status, 422);
    const { funcao } = montar();
    assert.equal((await chamarFuncao(funcao, { id: DESPESA, comando: { tipo: 'aprovar' } })).status, 400);
    assert.equal((await chamarFuncao(funcao, APROVAR, '')).status, 401);
  });
});
