import assert from 'node:assert/strict';
import { sucesso, type Resultado } from '@central/dominio';
import { fusoDeTeste } from '@central/dominio/testes';
import type { PedidoDaProjecaoDoCliente, ServidorDaProjecaoDoCliente } from '../_compartilhado/projecoesDoCliente.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from '../_compartilhado/resposta.ts';
import {
  chamarFuncao,
  CONSULTOR_RESPONSAVEL,
  FAZENDA,
  FAZENDA_QUE_NAO_EXISTE,
  LEITURA_DA_FAZENDA,
  type PerfilDeTeste,
} from '../_compartilhado/testes/documentosEmMemoria.ts';
import { USUARIO_DE_TESTE } from '../_compartilhado/testes/dependenciasEmMemoria.ts';
import { definirGuardarDietaPlanejada } from './guardarDietaPlanejada.ts';

const CONTEUDO = {
  sistemas: [
    {
      id: 'conf',
      nome: 'Confinamento',
      descricao: '',
      ingredientes: ['Milho', 'Núcleo'],
      fases: [
        { nome: 'Adaptação', dias: 14, kgPorCabecaDia: 6.5, composicaoPct: { Milho: 70, Núcleo: 30 } },
        { nome: 'Terminação', dias: 86, kgPorCabecaDia: 8, composicaoPct: { Milho: 70, Núcleo: 30 } },
      ],
      entradas: 100,
      origemDasEntradas: '',
      periodo: '',
      comprarAte: {},
    },
  ],
};
const CONTEUDO_COM_COMPOSICAO_INVALIDA = {
  sistemas: [
    {
      id: 'conf',
      nome: 'Confinamento',
      descricao: '',
      ingredientes: ['Milho', 'Núcleo'],
      fases: [{ nome: 'Adaptação', dias: 14, kgPorCabecaDia: 6.5, composicaoPct: { Milho: 60, Núcleo: 30 } }],
      entradas: 100,
      origemDasEntradas: '',
      periodo: '',
      comprarAte: {},
    },
  ],
};
const PEDIDO = { fazendaId: FAZENDA, conteudo: CONTEUDO };
const RECUSA = falhaNaFuncao('regra', { codigo: 'falha_ao_gravar_dieta' });

function montar(perfil: PerfilDeTeste = CONSULTOR_RESPONSAVEL) {
  const gravacoes: PedidoDaProjecaoDoCliente[] = [];
  const responder = (): Resultado<number, FalhaNaFuncao> => sucesso(gravacoes.length);
  const servidor: ServidorDaProjecaoDoCliente<number> = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...perfil }),
    lerFazenda: (fazendaId) =>
      Promise.resolve(
        fazendaId === FAZENDA_QUE_NAO_EXISTE ? undefined : { id: fazendaId, fuso: fusoDeTeste('America/Cuiaba') },
      ),
    gravar: (pedido) => {
      gravacoes.push(pedido);
      return Promise.resolve(responder());
    },
  };
  return { funcao: definirGuardarDietaPlanejada(servidor), gravacoes };
}

Deno.test('D-122 · ENG-103 · guardar-dieta-planejada grava para o consultor com a versão nova', async () => {
  const { funcao, gravacoes } = montar();

  const { status, corpo } = await chamarFuncao(funcao, PEDIDO);

  assert.equal(status, 200);
  assert.deepEqual(corpo, { ok: true, dados: { versao: 1 } });
  const gravacao = gravacoes.at(0);
  assert.ok(gravacao !== undefined);
  assert.equal(gravacao.autorId, USUARIO_DE_TESTE.id);
  assert.deepEqual(gravacao.conteudo, CONTEUDO);
});

Deno.test('D-122 · ENG-103 · guardar-dieta-planejada recusa entrada inválida com 400', async () => {
  const { funcao } = montar();

  assert.equal((await chamarFuncao(funcao, { ...PEDIDO, fazendaId: 'sem-uuid' })).status, 400);
  assert.equal((await chamarFuncao(funcao, { ...PEDIDO, conteudo: 'texto' })).status, 400);
});

Deno.test(
  'D-122 · ENG-103 · guardar-dieta-planejada recusa composição que não soma 100 com 422 e não grava',
  async () => {
    const { funcao, gravacoes } = montar();

    const { status, corpo } = await chamarFuncao(funcao, {
      ...PEDIDO,
      conteudo: CONTEUDO_COM_COMPOSICAO_INVALIDA,
    });

    assert.equal(status, 422);
    assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'composicao_nao_soma_100' }] });
    assert.equal(gravacoes.length, 0);
  },
);

Deno.test('D-122 · ENG-103 · guardar-dieta-planejada sem sessão é 401 e não grava', async () => {
  const { funcao, gravacoes } = montar();

  assert.equal((await chamarFuncao(funcao, PEDIDO, '')).status, 401);
  assert.equal(gravacoes.length, 0);
});

Deno.test('D-122 · ENG-103 · guardar-dieta-planejada sem vínculo ou sem perfil é 403', async () => {
  const semVinculo = montar();
  const semPerfil = montar(LEITURA_DA_FAZENDA);

  assert.equal((await chamarFuncao(semVinculo.funcao, { ...PEDIDO, fazendaId: FAZENDA_QUE_NAO_EXISTE })).status, 403);
  assert.equal((await chamarFuncao(semPerfil.funcao, PEDIDO)).status, 403);
  assert.equal(semPerfil.gravacoes.length, 0);
});

Deno.test('D-122 · ENG-103 · guardar-dieta-planejada devolve a falha da gravação sem inventar versão', async () => {
  const gravacoes: PedidoDaProjecaoDoCliente[] = [];
  const servidor: ServidorDaProjecaoDoCliente<number> = {
    lerUsuarioParaAutorizar: (usuarioId) => Promise.resolve({ id: usuarioId, ...CONSULTOR_RESPONSAVEL }),
    lerFazenda: (fazendaId) => Promise.resolve({ id: fazendaId, fuso: fusoDeTeste('America/Cuiaba') }),
    gravar: (pedido) => {
      gravacoes.push(pedido);
      return Promise.resolve({ ok: false, erro: RECUSA });
    },
  };

  const { status, corpo } = await chamarFuncao(definirGuardarDietaPlanejada(servidor), PEDIDO);

  assert.equal(status, 422);
  assert.deepEqual(corpo, { ok: false, erros: [{ codigo: 'falha_ao_gravar_dieta' }] });
  assert.equal(gravacoes.length, 1);
});

Deno.test('D-122 · ENG-103 · guardar-dieta-planejada aceita a regravação do mesmo conteúdo', async () => {
  const { funcao, gravacoes } = montar();

  assert.equal((await chamarFuncao(funcao, PEDIDO)).status, 200);
  assert.equal((await chamarFuncao(funcao, PEDIDO)).status, 200);
  assert.equal(gravacoes.length, 2);
});
