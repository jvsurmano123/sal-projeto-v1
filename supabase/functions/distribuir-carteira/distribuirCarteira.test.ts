import assert from 'node:assert/strict';
import type { CarteiraDoCliente } from '@central/dominio';
import { montarGestaoEmMemoria } from '../_compartilhado/testes/gestaoEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirDistribuirCarteira } from './distribuirCarteira.ts';

const CLIENTE = '0190f3a2-7c4e-7a10-9b1d-0000000006a1';
const CHAVE = '0190f3a2-7c4e-7a10-9b1d-0000000006c1';
const OUTRA_CHAVE = '0190f3a2-7c4e-7a10-9b1d-0000000006c2';
const ANA = '0190f3a2-7c4e-7a10-9b1d-0000000006b1';
const CARLA = '0190f3a2-7c4e-7a10-9b1d-0000000006b2';
const GESTOR: PerfilDeTeste = {
  vinculos: [{ papel: 'gestor_regiao', fazendaId: FAZENDA_DA_CARTEIRA }],
  equipeMaxima: ['gestor'],
};
const CARTEIRA: CarteiraDoCliente = {
  id: CLIENTE,
  versao: 1,
  fazendaIds: [FAZENDA_DA_CARTEIRA],
  responsavelId: ANA,
  secundarioId: null,
  trocaTemporaria: null,
};

function pedido(comando: object = { tipo: 'trocar_responsavel', consultorId: CARLA, inicio: '2027-01-10' }) {
  return { chave: CHAVE, id: CLIENTE, comando };
}

function funcao(perfil: PerfilDeTeste = GESTOR, carteira: CarteiraDoCliente = CARTEIRA) {
  return definirDistribuirCarteira(montarGestaoEmMemoria(perfil, [carteira]).servidor);
}

Deno.test('distribuir-carteira troca o responsável só pelo gestor da região (D-340, D-342)', async (t) => {
  await t.step('gestor da região troca: 200 com a versão seguinte', async () => {
    assert.deepEqual((await chamarFuncao(funcao(), pedido())).corpo, { ok: true, dados: { id: CLIENTE, versao: 2 } });
  });

  await t.step('consultor não distribui; cliente com fazenda fora da região também não: 403', async () => {
    assert.equal((await chamarFuncao(funcao(CONSULTOR_DA_FAZENDA), pedido())).status, 403);
    const foraDaRegiao = { ...CARTEIRA, fazendaIds: [FAZENDA_DA_CARTEIRA, FAZENDA_DE_OUTRA_CARTEIRA] };
    assert.equal((await chamarFuncao(funcao(GESTOR, foraDaRegiao), pedido())).status, 403);
  });

  await t.step('troca temporária precisa de fim depois do início', async () => {
    const troca = { tipo: 'troca_temporaria', consultorId: CARLA, inicio: '2027-01-15', fim: '2027-02-15' };
    assert.equal((await chamarFuncao(funcao(), pedido(troca))).status, 200);
    assert.equal((await chamarFuncao(funcao(), pedido({ ...troca, fim: '2027-01-15' }))).status, 422);
  });

  await t.step('entrada fora do formato: 400; sem sessão: 401', async () => {
    assert.equal((await chamarFuncao(funcao(), pedido({ tipo: 'trocar_responsavel', consultorId: 'x' }))).status, 400);
    assert.equal((await chamarFuncao(funcao(), pedido(), '')).status, 401);
  });

  await t.step('ENG-090 · a mesma chave com outro conteúdo dá 409; trocar para o mesmo é recusado', async () => {
    const umaFuncao = funcao();
    await chamarFuncao(umaFuncao, pedido());
    const trocado = { ...pedido({ tipo: 'trocar_secundario', consultorId: null, inicio: '2027-01-10' }) };
    assert.equal((await chamarFuncao(umaFuncao, { ...trocado, chave: CHAVE })).status, 409);
    assert.equal((await chamarFuncao(umaFuncao, { ...trocado, chave: OUTRA_CHAVE })).status, 422);
  });
});
