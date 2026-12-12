import assert from 'node:assert/strict';
import { esquemaDaFazendaAberta, esquemaDeRespostaDaFuncao } from '@central/contratos';
import { montarConsultorEmMemoria, RESUMO_COMPLETO_PARA_ABRIR } from '../_compartilhado/testes/consultorEmMemoria.ts';
import {
  AGORA,
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  GERENTE_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirAbrirFazenda } from './abrirFazenda.ts';

const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000e901';
const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDaFazendaAberta);

function montar(perfil: PerfilDeTeste = CONSULTOR_DA_FAZENDA, resumo = RESUMO_COMPLETO_PARA_ABRIR) {
  const cenario = montarConsultorEmMemoria(perfil, [resumo]);
  return { ...cenario, funcao: definirAbrirFazenda(cenario.servidor) };
}

Deno.test('D-965 · D-311 · abrir-fazenda grava a fazenda aberta só com o mínimo completo', async (t) => {
  await t.step('consultor da fazenda com o mínimo completo: 200 com data e autor', async () => {
    const { funcao, abertas } = montar();
    const { status, corpo } = await chamarFuncao(funcao, { chave: CHAVE, fazendaId: FAZENDA_DA_CARTEIRA });
    assert.equal(status, 200);
    assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
    assert.deepEqual(corpo, {
      ok: true,
      dados: {
        fazendaId: FAZENDA_DA_CARTEIRA,
        abertaEm: new Date(AGORA).toISOString(),
        abertaPor: abertas[0]?.autorId,
      },
    });
    assert.equal(abertas.length, 1);
  });

  await t.step('abrir de novo devolve a mesma abertura e não grava outra', async () => {
    const { funcao, abertas } = montar();
    const primeira = await chamarFuncao(funcao, { chave: CHAVE, fazendaId: FAZENDA_DA_CARTEIRA });
    const segunda = await chamarFuncao(funcao, { chave: CHAVE, fazendaId: FAZENDA_DA_CARTEIRA });
    assert.deepEqual(segunda.corpo, primeira.corpo);
    assert.equal(abertas.length, 1);
  });

  for (const [item, resumo] of [
    ['retiro', { ...RESUMO_COMPLETO_PARA_ABRIR, retiros: 0 }],
    ['pasto', { ...RESUMO_COMPLETO_PARA_ABRIR, pastos: 0 }],
    ['lote', { ...RESUMO_COMPLETO_PARA_ABRIR, lotes: 0 }],
    ['lote_sem_cabecas', { ...RESUMO_COMPLETO_PARA_ABRIR, lotesIncompletos: 1 }],
    ['dono', { ...RESUMO_COMPLETO_PARA_ABRIR, donoConvidado: false }],
  ] as const) {
    await t.step(`sem ${item}: 422 com o item que falta e nada gravado`, async () => {
      const { funcao, abertas } = montar(CONSULTOR_DA_FAZENDA, resumo);
      const { status, corpo } = await chamarFuncao(funcao, { chave: CHAVE, fazendaId: FAZENDA_DA_CARTEIRA });
      assert.equal(status, 422);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'minimo_para_abrir_incompleto', campo: item }] });
      assert.equal(abertas.length, 0);
    });
  }

  await t.step('D-1032 · consultor secundário não abre: 403', async () => {
    const secundario: PerfilDeTeste = {
      equipeMaxima: ['consultor'],
      vinculos: [{ papel: 'consultor_secundario', fazendaId: FAZENDA_DA_CARTEIRA }],
    };
    const { funcao, abertas } = montar(secundario);
    assert.equal((await chamarFuncao(funcao, { chave: CHAVE, fazendaId: FAZENDA_DA_CARTEIRA })).status, 403);
    assert.equal(abertas.length, 0);
  });

  await t.step('gerente da fazenda não abre: 403', async () => {
    const { funcao } = montar(GERENTE_DA_FAZENDA);
    const { status } = await chamarFuncao(funcao, { chave: CHAVE, fazendaId: FAZENDA_DA_CARTEIRA });
    assert.equal(status, 403);
  });

  await t.step('D-066 · fazenda de outra carteira: 403', async () => {
    const { funcao } = montar(CONSULTOR_DA_FAZENDA, {
      ...RESUMO_COMPLETO_PARA_ABRIR,
      fazendaId: FAZENDA_DE_OUTRA_CARTEIRA,
    });
    const { status } = await chamarFuncao(funcao, { chave: CHAVE, fazendaId: FAZENDA_DE_OUTRA_CARTEIRA });
    assert.equal(status, 403);
  });
});
