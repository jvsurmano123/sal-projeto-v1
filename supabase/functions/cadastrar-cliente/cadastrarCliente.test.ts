import assert from 'node:assert/strict';
import { montarConsultorEmMemoria } from '../_compartilhado/testes/consultorEmMemoria.ts';
import {
  chamarFuncao,
  CONSULTOR_DA_FAZENDA,
  GERENTE_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/padroesEmMemoria.ts';
import { definirCadastrarCliente } from './cadastrarCliente.ts';

const ID = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';
const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000c2';
const CHAVE = '0190f3a2-7c4e-7a10-9b1d-00000000c0a1';

const CLIENTE = {
  id: ID,
  nome: 'Agropecuária Nova',
  tipoPessoa: 'juridica',
  documento: '12.345.678/0001-90',
  fazendas: [{ fazendaId: FAZENDA, nome: 'Fazenda Nova', fuso: 'America/Rio_Branco' }],
  socios: ['Ana Sócia'],
};

function pedido(cliente: object = CLIENTE) {
  return { chave: CHAVE, id: ID, comando: { tipo: 'cadastrar', cliente } };
}

function montar(perfil: PerfilDeTeste = CONSULTOR_DA_FAZENDA) {
  const cenario = montarConsultorEmMemoria(perfil);
  return { ...cenario, funcao: definirCadastrarCliente(cenario.servidor) };
}

Deno.test('T-120 · cadastrar-cliente cria o cliente com o consultor responsável', async (t) => {
  await t.step('consultor cadastra: 200 e o documento fica só com dígitos', async () => {
    const { funcao, repositorios } = montar();
    const { status, corpo } = await chamarFuncao(funcao, pedido());
    assert.equal(status, 200);
    assert.deepEqual(corpo, { ok: true, dados: { id: ID, versao: 1 } });
    const lido = await repositorios.clientes.ler(ID);
    assert.ok(lido.ok && lido.valor !== null);
    assert.equal(lido.valor.documento, '12345678000190');
    assert.equal(lido.valor.fazendas[0]?.fuso, 'America/Rio_Branco');
    assert.deepEqual(lido.valor.socios, ['Ana Sócia']);
  });

  await t.step('fuso fora da lista do Brasil: 400', async () => {
    const fazendas = [{ fazendaId: FAZENDA, nome: 'Fazenda Nova', fuso: 'Europe/Lisbon' }];
    assert.equal((await chamarFuncao(montar().funcao, pedido({ ...CLIENTE, fazendas }))).status, 400);
  });

  await t.step('gente da fazenda não cadastra cliente: 403', async () => {
    assert.equal((await chamarFuncao(montar(GERENTE_DA_FAZENDA).funcao, pedido())).status, 403);
  });

  await t.step('documento com tamanho errado: 422', async () => {
    const { status, corpo } = await chamarFuncao(montar().funcao, pedido({ ...CLIENTE, tipoPessoa: 'fisica' }));
    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'documento_invalido' }] });
  });

  await t.step('ENG-090 · repetir a chave devolve o mesmo', async () => {
    const { funcao } = montar();
    const primeira = await chamarFuncao(funcao, pedido());
    assert.deepEqual((await chamarFuncao(funcao, pedido())).corpo, primeira.corpo);
  });
});
