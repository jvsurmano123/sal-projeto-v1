import assert from 'node:assert/strict';
import { sucesso } from '@central/dominio';
import { fusoDeTeste } from '@central/dominio/testes';
import type { PedidoDaProjecaoDoCliente, ServidorDaProjecaoDoCliente } from '../_compartilhado/projecoesDoCliente.ts';
import { falhaNaFuncao } from '../_compartilhado/resposta.ts';
import {
  chamarFuncao,
  CONSULTOR_SECUNDARIO,
  FAZENDA,
  FAZENDA_QUE_NAO_EXISTE,
  LEITURA_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/documentosEmMemoria.ts';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { definirGuardarGiroDeConfinamento } from './guardarGiroDeConfinamento.ts';

const GIRO = {
  id: '0190f3a2-7c4e-7a10-9b1d-00000000b201',
  entrada: '2027-01-05',
  cabecas: 120,
  pesoEntradaKg: 380,
  situacao: 'em-andamento',
};
const PEDIDO = { fazendaId: FAZENDA, giro: GIRO };

function montar(perfil: PerfilDeTeste = CONSULTOR_SECUNDARIO) {
  const gravacoes: PedidoDaProjecaoDoCliente[] = [];
  const servidor: ServidorDaProjecaoDoCliente<string> = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...perfil }),
    lerFazenda: (fazendaId) =>
      Promise.resolve(
        fazendaId === FAZENDA_QUE_NAO_EXISTE ? undefined : { id: fazendaId, fuso: fusoDeTeste('America/Cuiaba') },
      ),
    gravar: (pedido) => {
      gravacoes.push(pedido);
      return Promise.resolve(sucesso(GIRO.id));
    },
  };
  return { funcao: definirGuardarGiroDeConfinamento(servidor), gravacoes };
}

Deno.test('D-123 · ENG-103 · guardar-giro-de-confinamento grava o giro e devolve o id', async () => {
  const { funcao, gravacoes } = montar();

  const { status, corpo } = await chamarFuncao(funcao, PEDIDO);

  assert.equal(status, 200);
  assert.deepEqual(corpo, { ok: true, dados: { id: GIRO.id } });
  const gravacao = gravacoes.at(0);
  assert.ok(gravacao !== undefined);
  assert.equal(gravacao.autorId, USUARIO_DE_TESTE.id);
  assert.deepEqual(gravacao.conteudo, GIRO);
});

Deno.test('D-123 · ENG-103 · guardar-giro-de-confinamento recusa entrada inválida com 400', async () => {
  const { funcao } = montar();

  assert.equal((await chamarFuncao(funcao, { ...PEDIDO, fazendaId: 'sem-uuid' })).status, 400);
  assert.equal((await chamarFuncao(funcao, { ...PEDIDO, giro: { ...GIRO, cabecas: 0 } })).status, 400);
  assert.equal((await chamarFuncao(funcao, { ...PEDIDO, giro: { ...GIRO, situacao: 'encerrado' } })).status, 400);
});

Deno.test('D-123 · ENG-103 · guardar-giro-de-confinamento sem sessão é 401 e não grava', async () => {
  const { funcao, gravacoes } = montar();

  assert.equal((await chamarFuncao(funcao, PEDIDO, '')).status, 401);
  assert.equal(gravacoes.length, 0);
});

Deno.test('D-123 · ENG-103 · guardar-giro-de-confinamento sem vínculo ou sem perfil é 403', async () => {
  const semVinculo = montar();
  const semPerfil = montar(LEITURA_DA_FAZENDA);

  assert.equal((await chamarFuncao(semVinculo.funcao, { ...PEDIDO, fazendaId: FAZENDA_QUE_NAO_EXISTE })).status, 403);
  assert.equal((await chamarFuncao(semPerfil.funcao, PEDIDO)).status, 403);
  assert.equal(semPerfil.gravacoes.length, 0);
});

Deno.test('D-123 · ENG-103 · guardar-giro-de-confinamento devolve a falha da gravação sem inventar id', async () => {
  const servidor: ServidorDaProjecaoDoCliente<string> = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...CONSULTOR_SECUNDARIO }),
    lerFazenda: (fazendaId) => Promise.resolve({ id: fazendaId, fuso: fusoDeTeste('America/Cuiaba') }),
    gravar: () => Promise.resolve({ ok: false, erro: falhaNaFuncao('regra', { codigo: 'falha_ao_gravar_giro' }) }),
  };

  const { status, corpo } = await chamarFuncao(definirGuardarGiroDeConfinamento(servidor), PEDIDO);

  assert.equal(status, 422);
  assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'falha_ao_gravar_giro' }] });
});
