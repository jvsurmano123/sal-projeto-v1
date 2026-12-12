import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao, esquemaDoSaldoInicialGravado } from '@central/contratos';
import {
  INSUMO_DA_FAZENDA,
  montarConsultorEmMemoria,
  RESUMO_COMPLETO_PARA_ABRIR,
} from '../_compartilhado/testes/consultorEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  GERENTE_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirGravarSaldoInicial } from './gravarSaldoInicial.ts';

const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000e5a1';
const OUTRA_CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000e5a2';
const OUTRO_INSUMO = '0190f3a2-7c4e-7a10-9b1d-0000000000e6';
const esquemaDaResposta = esquemaDeRespostaDaFuncao(esquemaDoSaldoInicialGravado);
const SECUNDARIO: PerfilDeTeste = {
  equipeMaxima: ['consultor'],
  vinculos: [{ papel: 'consultor_secundario', fazendaId: FAZENDA_DA_CARTEIRA }],
};

function pedido(chave = CHAVE, quilos = 1250.5, insumoId = INSUMO_DA_FAZENDA) {
  return { chave, fazendaId: FAZENDA_DA_CARTEIRA, insumoId, quilos };
}

function montar(perfil: PerfilDeTeste = CONSULTOR_DA_FAZENDA, resumo = RESUMO_COMPLETO_PARA_ABRIR) {
  const cenario = montarConsultorEmMemoria(perfil, [resumo]);
  return { ...cenario, funcao: definirGravarSaldoInicial(cenario.servidor) };
}

Deno.test(
  'D-313 · D-1032 · gravar-saldo-inicial: o consultor responsável grava o saldo contado antes de abrir',
  async (t) => {
    await t.step('consultor responsável antes da abertura: 200 e o saldo fica gravado', async () => {
      const { funcao, saldosGravados } = montar();
      const { status, corpo } = await chamarFuncao(funcao, pedido());
      assert.equal(status, 200);
      assert.equal(esquemaDaResposta.safeParse(corpo).success, true);
      assert.deepEqual(saldosGravados, [
        { fazendaId: FAZENDA_DA_CARTEIRA, insumoId: INSUMO_DA_FAZENDA, quilos: 1250.5 },
      ]);
    });

    await t.step('depois da abertura: 422 fazenda_ja_aberta', async () => {
      const aberta = {
        ...RESUMO_COMPLETO_PARA_ABRIR,
        abertura: { abertaEm: '2027-01-10T16:00:00.000Z', abertaPor: 'x' },
      };
      const { status, corpo } = await chamarFuncao(montar(CONSULTOR_DA_FAZENDA, aberta).funcao, pedido());
      assert.equal(status, 422);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'fazenda_ja_aberta' }] });
    });

    for (const [nome, perfil] of [
      ['consultor secundário', SECUNDARIO],
      ['gerente da fazenda', GERENTE_DA_FAZENDA],
    ] as const) {
      await t.step(`${nome}: 403`, async () => {
        assert.equal((await chamarFuncao(montar(perfil).funcao, pedido())).status, 403);
      });
    }

    await t.step('um saldo inicial por insumo: o segundo é recusado', async () => {
      const { funcao } = montar();
      assert.equal((await chamarFuncao(funcao, pedido())).status, 200);
      const { status, corpo } = await chamarFuncao(funcao, pedido(OUTRA_CHAVE, 10));
      assert.equal(status, 422);
      assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'saldo_inicial_ja_gravado' }] });
    });

    await t.step('insumo de outra fazenda: 422; quilos negativos: 400', async () => {
      assert.equal((await chamarFuncao(montar().funcao, pedido(CHAVE, 5, OUTRO_INSUMO))).status, 422);
      assert.equal((await chamarFuncao(montar().funcao, pedido(CHAVE, -1))).status, 400);
    });
  },
);
