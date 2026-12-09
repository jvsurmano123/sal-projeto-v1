import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao } from '@central/contratos';
import { criarRecalcularDerivados } from '@central/aplicacao';
import { criarMotorDeDerivadosEmMemoria } from '@central/aplicacao/testes';
import { diaDeTeste, fusoDeTeste, instanteDeTeste } from '@central/dominio/testes';
import {
  criarManipuladorSemUsuario,
  type DependenciasDaFuncaoSemUsuario,
} from '../_compartilhado/manipuladorSemUsuario.ts';
import type { LinhaDeLog } from '../_compartilhado/log.ts';
import { definirRecalcularDerivados, esquemaDoRecalculoDosDerivados } from './recalcularDerivados.ts';

const CHAVE = 'chave-de-servico-do-motor';
const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
const AGORA = instanteDeTeste('2026-12-09T12:00:00-04:00');

function cenario() {
  const emMemoria = criarMotorDeDerivadosEmMemoria({
    agora: AGORA,
    fazenda: { id: FAZENDA, clienteId: 'cliente-1', fuso: fusoDeTeste('America/Cuiaba'), ativa: true },
    ultimoLancamentoEm: instanteDeTeste('2026-12-04T12:00:00-04:00'),
    acoes: [
      {
        id: 'acao-1',
        titulo: 'Revisar sal',
        prazo: diaDeTeste('2026-12-08'),
        prioridade: 'alta',
        situacao: 'aberta',
      },
    ],
    transferencias: [{ eventoId: 'evento-1', sincronizadoEm: instanteDeTeste('2026-12-07T12:00:00-04:00') }],
    npsDoTrimestre: 'sem_resposta',
  });
  const definicao = definirRecalcularDerivados({
    chaveDeServico: CHAVE,
    recalcularDerivados: criarRecalcularDerivados(emMemoria.portas),
  });
  const linhas: LinhaDeLog[] = [];
  const dependencias: DependenciasDaFuncaoSemUsuario = {
    chavesDeServico: [CHAVE],
    escreverLog: (linha) => linhas.push(linha),
    rastrearErro: { capturar: () => Promise.resolve(undefined) },
    agoraEmMs: () => 0,
    novoIdDeRequisicao: () => 'requisicao-1',
  };
  return { emMemoria, chamar: criarManipuladorSemUsuario(definicao, dependencias), linhas };
}

function pedido({
  metodo = 'POST',
  token = CHAVE,
  corpo = JSON.stringify({ fazendaId: FAZENDA }),
}: {
  readonly metodo?: string;
  readonly token?: string | null;
  readonly corpo?: string;
} = {}): Request {
  return new Request('http://local/recalcular-derivados', {
    method: metodo,
    headers: token === null ? {} : { authorization: `Bearer ${token}` },
    ...(metodo === 'GET' || metodo === 'OPTIONS' ? {} : { body: corpo }),
  });
}

Deno.test('D-993 · recalcular-derivados · contrato da função de serviço', async (t) => {
  await t.step('o serviço com a chave do Vault recalcula e devolve o resumo', async () => {
    const c = cenario();

    const resposta = await c.chamar(pedido());
    const corpo: unknown = await resposta.json();

    assert.equal(resposta.status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: { fazendaId: FAZENDA, alertasAbertos: 2, alertasFechados: 0, fatosRegistrados: 2 },
    });
    assert.equal(esquemaDeRespostaDaFuncao(esquemaDoRecalculoDosDerivados).safeParse(corpo).success, true);
    assert.equal(
      c.linhas.some((linha) => linha.fazenda_id === FAZENDA),
      true,
    );
  });

  await t.step('duas execuções iguais não geram escrita nova, então a auditoria não cresce', async () => {
    const c = cenario();
    await c.chamar(pedido());
    const escritas = [...c.emMemoria.escritas];

    const resposta = await c.chamar(pedido());
    const corpo: unknown = await resposta.json();

    assert.equal(resposta.status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: { fazendaId: FAZENDA, alertasAbertos: 0, alertasFechados: 0, fatosRegistrados: 0 },
    });
    assert.deepEqual(c.emMemoria.escritas, escritas);
  });

  await t.step('quando as condições somem, a execução seguinte fecha os dois alertas sem regravar fatos', async () => {
    const c = cenario();
    await c.chamar(pedido());
    c.emMemoria.trocar({
      ultimoLancamentoEm: AGORA,
      acoes: [],
      transferencias: [],
      npsDoTrimestre: 'respondida',
    });

    const resposta = await c.chamar(pedido());
    const corpo: unknown = await resposta.json();

    assert.equal(resposta.status, 200);
    assert.deepEqual(corpo, {
      ok: true,
      dados: { fazendaId: FAZENDA, alertasAbertos: 0, alertasFechados: 2, fatosRegistrados: 0 },
    });
  });

  await t.step('corpo inválido é 400 com entrada_invalida', async () => {
    const c = cenario();

    const resposta = await c.chamar(pedido({ corpo: JSON.stringify({}) }));
    const corpo: unknown = await resposta.json();

    assert.equal(resposta.status, 400);
    assert.deepEqual(corpo, {
      ok: false,
      erros: [{ codigo: 'campo_invalido', campo: 'fazendaId', detalhe: 'invalid_type' }],
    });
  });

  await t.step('sem chave é 401 e com a chave errada é 403', async () => {
    const c = cenario();

    assert.equal((await c.chamar(pedido({ token: null }))).status, 401);
    assert.equal((await c.chamar(pedido({ token: 'outra-chave' }))).status, 403);
    assert.equal(c.emMemoria.escritas.length, 0);
  });

  await t.step('método diferente de POST é 405', async () => {
    const c = cenario();

    assert.equal((await c.chamar(pedido({ metodo: 'GET' }))).status, 405);
  });
});
