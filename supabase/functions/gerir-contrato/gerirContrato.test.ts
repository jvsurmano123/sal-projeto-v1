import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao } from '@central/contratos';
import { esquemaDaRespostaDaGestao } from '../_compartilhado/gestao.ts';
import { montarGestaoEmMemoria } from '../_compartilhado/testes/gestaoEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  FAZENDA_DA_CARTEIRA,
  FAZENDA_DE_OUTRA_CARTEIRA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirGerirContrato } from './gerirContrato.ts';

const ID = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000c4a1';
const OUTRA_CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000c4a2';
const esquema = esquemaDeRespostaDaFuncao(esquemaDaRespostaDaGestao);
const GESTOR_DA_REGIAO: PerfilDeTeste = {
  equipeMaxima: ['gestor'],
  vinculos: [{ papel: 'gestor_regiao', fazendaId: FAZENDA_DA_CARTEIRA }],
};

function pedido(fazendaId: string = FAZENDA_DA_CARTEIRA) {
  return {
    chave: CHAVE,
    id: ID,
    comando: {
      tipo: 'criar',
      contrato: {
        id: ID,
        clienteId: OUTRA_CHAVE,
        inicio: '2027-01-01',
        fim: '2028-01-01',
        renovacao: 'manual',
        fazendas: [{ fazendaId, frequencia: 'mensal' }],
        mensalidade: 9800,
      },
    },
  };
}

function montar(perfil = GESTOR_DA_REGIAO) {
  const cenario = montarGestaoEmMemoria(perfil);
  return { ...cenario, funcao: definirGerirContrato(cenario.servidor) };
}

Deno.test('gerir-contrato grava o que o domínio permite e recusa o resto', async (t) => {
  await t.step('quem pode grava: 200 com a versão 1', async () => {
    const { status, corpo } = await chamarFuncao(montar().funcao, pedido());
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: ID, versao: 1 } });
    assert.equal(esquema.safeParse(corpo).success, true);
  });

  await t.step('fora do perfil: 403', async () => {
    const { status, corpo } = await chamarFuncao(montar(CONSULTOR_DA_FAZENDA).funcao, pedido());
    assert.equal(status, 403);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'acao_fora_do_perfil' }] });
  });

  await t.step('D-066 · fazenda de outra pessoa: 403', async () => {
    const { status } = await chamarFuncao(montar().funcao, pedido(FAZENDA_DE_OUTRA_CARTEIRA));
    assert.equal(status, 403);
  });

  await t.step('sem sessão: 401; entrada fora do formato: 400', async () => {
    assert.equal((await chamarFuncao(montar().funcao, pedido(), '')).status, 401);
    assert.equal((await chamarFuncao(montar().funcao, { ...pedido(), id: 'x' })).status, 400);
  });

  await t.step('ENG-090 · repetir a chave devolve o mesmo e a chave com outro conteúdo dá 409', async () => {
    const { funcao } = montar();
    const primeira = await chamarFuncao(funcao, pedido());
    assert.deepEqual((await chamarFuncao(funcao, pedido())).corpo, primeira.corpo);
    const trocada = { ...pedido(), comando: { tipo: 'renovar', fim: '2029-01-01', mensalidade: 10500 } };
    assert.equal((await chamarFuncao(funcao, trocada)).status, 409);
  });

  await t.step('o passo seguinte avança a versão', async () => {
    const { funcao } = montar();
    await chamarFuncao(funcao, pedido());
    const { corpo } = await chamarFuncao(funcao, {
      chave: OUTRA_CHAVE,
      id: ID,
      comando: { tipo: 'renovar', fim: '2029-01-01', mensalidade: 10500 },
    });
    assert.deepEqual(corpo, { ok: true, dados: { id: ID, versao: 2 } });
  });
});

const CHAVE_DO_REAJUSTE = '0190f3a2-7c4e-7a10-9b1d-00000000c4a3';

function reajuste(vigenteDesde: string) {
  return { chave: CHAVE_DO_REAJUSTE, id: ID, comando: { tipo: 'reajustar', mensalidade: 10500, vigenteDesde } };
}

Deno.test('D-623 · T-304 · gerir-contrato reajusta o valor com data de vigência', async (t) => {
  await t.step('o gestor reajusta: versão nova com o valor novo e a mesma vigência', async () => {
    const { funcao, repositorios } = montar();
    await chamarFuncao(funcao, pedido());
    const { status, corpo } = await chamarFuncao(funcao, reajuste('2027-07-01'));
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: ID, versao: 2 } });
    const lido = await repositorios.contratos.ler(ID);
    assert.ok(lido.ok && lido.valor !== null);
    const { mensalidade, inicio, fim } = lido.valor;
    assert.deepEqual({ mensalidade, inicio, fim }, { mensalidade: 10500, inicio: '2027-01-01', fim: '2028-01-01' });
  });

  await t.step('reajuste fora da vigência do contrato: 422', async () => {
    const { funcao } = montar();
    await chamarFuncao(funcao, pedido());
    const { status, corpo } = await chamarFuncao(funcao, reajuste('2028-01-01'));
    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'contrato_com_reajuste_fora_da_vigencia' }] });
  });

  await t.step('consultor e gestor de outra região: 403', async () => {
    const { funcao, trocarPerfil } = montar();
    await chamarFuncao(funcao, pedido());
    trocarPerfil(CONSULTOR_DA_FAZENDA);
    assert.equal((await chamarFuncao(funcao, reajuste('2027-07-01'))).status, 403);
    trocarPerfil({
      equipeMaxima: ['gestor'],
      vinculos: [{ papel: 'gestor_regiao', fazendaId: FAZENDA_DE_OUTRA_CARTEIRA }],
    });
    assert.equal((await chamarFuncao(funcao, reajuste('2027-07-01'))).status, 403);
  });
});
