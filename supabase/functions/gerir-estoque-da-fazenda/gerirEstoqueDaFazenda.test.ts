import assert from 'node:assert/strict';
import { falha, sucesso } from '@central/dominio';
import type {
  PedidoDoNovoInsumo,
  PedidoDoPrecoDaEntrada,
  ServidorDoEstoqueDaFazenda,
} from '../_compartilhado/estoqueDaFazenda.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';
import {
  chamarFuncao,
  CONSULTOR_RESPONSAVEL,
  DONO_DA_FAZENDA,
  FAZENDA,
  FAZENDA_QUE_NAO_EXISTE,
  GERENTE_DA_FAZENDA,
  LEITURA_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/documentosEmMemoria.ts';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { definirGerirEstoqueDaFazenda } from './gerirEstoqueDaFazenda.ts';

const INSUMO = '0190f3a2-7c4e-7a10-9b1d-00000000e521';
const ENTRADA = '0190f3a2-7c4e-7a10-9b1d-00000000e522';
const NOVO_INSUMO = { acao: 'novo_insumo', fazendaId: FAZENDA, codigo: 'nucleo_da_seca' };
const PRECO_DA_ENTRADA = { acao: 'preco_da_entrada', fazendaId: FAZENDA, entradaEventoId: ENTRADA, precoKg: 2.75 };
const SUPLEMENTADOR_DA_FAZENDA: PerfilDeTeste = {
  vinculos: [{ papel: 'usuario_fazenda', fazendaId: FAZENDA, perfil: 'suplementador', retiros: [] }],
  equipeMaxima: [],
};

function montar(perfil: PerfilDeTeste = GERENTE_DA_FAZENDA) {
  const insumos: PedidoDoNovoInsumo[] = [];
  const precos: PedidoDoPrecoDaEntrada[] = [];
  const servidor: ServidorDoEstoqueDaFazenda = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...perfil }),
    criarInsumoDoCatalogo: (pedido) => {
      insumos.push(pedido);
      return Promise.resolve(sucesso(INSUMO));
    },
    completarPrecoDaEntrada: (pedido) => {
      precos.push(pedido);
      return Promise.resolve(sucesso(null));
    },
  };
  return { funcao: definirGerirEstoqueDaFazenda(servidor), insumos, precos };
}

Deno.test('D-963 · E14 · gerir-estoque-da-fazenda cria o insumo do catálogo vigente e devolve o id', async () => {
  const { funcao, insumos } = montar();

  const { status, corpo } = await chamarFuncao(funcao, NOVO_INSUMO);

  assert.equal(status, 200);
  assert.deepEqual(corpo, { ok: true, dados: { insumoId: INSUMO } });
  assert.deepEqual(insumos, [{ fazendaId: FAZENDA, codigo: 'nucleo_da_seca', autorId: USUARIO_DE_TESTE.id }]);
});

Deno.test('D-324 · D-870 · gerir-estoque-da-fazenda completa o preço da entrada para quem vê R$', async () => {
  const { funcao, precos } = montar(DONO_DA_FAZENDA);

  const { status, corpo } = await chamarFuncao(funcao, PRECO_DA_ENTRADA);

  assert.equal(status, 200);
  assert.deepEqual(corpo, { ok: true, dados: { entradaEventoId: ENTRADA } });
  assert.deepEqual(precos, [
    { fazendaId: FAZENDA, entradaEventoId: ENTRADA, precoKg: 2.75, autorId: USUARIO_DE_TESTE.id },
  ]);
});

Deno.test('D-111 · gerir-estoque-da-fazenda recusa entrada inválida com 400', async () => {
  const { funcao, insumos, precos } = montar();

  assert.equal((await chamarFuncao(funcao, { ...NOVO_INSUMO, codigo: 'Núcleo da seca' })).status, 400);
  assert.equal((await chamarFuncao(funcao, { ...NOVO_INSUMO, fazendaId: 'sem-uuid' })).status, 400);
  assert.equal((await chamarFuncao(funcao, { ...PRECO_DA_ENTRADA, precoKg: 0 })).status, 400);
  assert.equal((await chamarFuncao(funcao, { ...PRECO_DA_ENTRADA, entradaEventoId: 'sem-uuid' })).status, 400);
  assert.equal((await chamarFuncao(funcao, { ...NOVO_INSUMO, acao: 'ajustar_saldo' })).status, 400);
  assert.equal(insumos.length + precos.length, 0);
});

Deno.test('D-111 · gerir-estoque-da-fazenda sem sessão é 401 e não grava', async () => {
  const { funcao, insumos, precos } = montar();

  assert.equal((await chamarFuncao(funcao, NOVO_INSUMO, '')).status, 401);
  assert.equal((await chamarFuncao(funcao, PRECO_DA_ENTRADA, '')).status, 401);
  assert.equal(insumos.length + precos.length, 0);
});

Deno.test('D-111 · o consultor só lê o estoque: novo insumo e preço são 403', async () => {
  const { funcao, insumos, precos } = montar(CONSULTOR_RESPONSAVEL);

  assert.equal((await chamarFuncao(funcao, NOVO_INSUMO)).status, 403);
  assert.equal((await chamarFuncao(funcao, PRECO_DA_ENTRADA)).status, 403);
  assert.equal(insumos.length + precos.length, 0);
});

Deno.test('D-111 · sem vínculo com a fazenda ou com perfil de leitura é 403', async () => {
  const semVinculo = montar();
  const leitura = montar(LEITURA_DA_FAZENDA);
  const outraFazenda = { ...NOVO_INSUMO, fazendaId: FAZENDA_QUE_NAO_EXISTE };

  assert.equal((await chamarFuncao(semVinculo.funcao, outraFazenda)).status, 403);
  assert.equal((await chamarFuncao(leitura.funcao, NOVO_INSUMO)).status, 403);
  assert.equal(semVinculo.insumos.length + leitura.insumos.length, 0);
});

Deno.test('D-054 · o suplementador cria o insumo, mas não informa preço porque não vê R$', async () => {
  const { funcao, insumos, precos } = montar(SUPLEMENTADOR_DA_FAZENDA);

  assert.equal((await chamarFuncao(funcao, NOVO_INSUMO)).status, 200);
  assert.equal((await chamarFuncao(funcao, PRECO_DA_ENTRADA)).status, 403);
  assert.equal(insumos.length, 1);
  assert.equal(precos.length, 0);
});

Deno.test('D-963 · D-870 · gerir-estoque-da-fazenda devolve a recusa do banco sem inventar id', async () => {
  const servidor: ServidorDoEstoqueDaFazenda = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...GERENTE_DA_FAZENDA }),
    criarInsumoDoCatalogo: () => Promise.resolve(falha(falhaNaFuncao('regra', { codigo: 'catalogo_sem_o_insumo' }))),
    completarPrecoDaEntrada: () =>
      Promise.resolve(falha(falhaNaFuncao('regra', { codigo: 'entrada_sem_preco_pendente' }))),
  };
  const funcao = definirGerirEstoqueDaFazenda(servidor);

  const novoInsumo = await chamarFuncao(funcao, NOVO_INSUMO);
  const preco = await chamarFuncao(funcao, PRECO_DA_ENTRADA);

  assert.equal(novoInsumo.status, 422);
  assert.deepEqual(novoInsumo.corpo, { ok: false, erros: [{ codigo: 'catalogo_sem_o_insumo' }] });
  assert.equal(preco.status, 422);
  assert.deepEqual(preco.corpo, { ok: false, erros: [{ codigo: 'entrada_sem_preco_pendente' }] });
});
