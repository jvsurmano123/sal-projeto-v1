import assert from 'node:assert/strict';
import { esquemaDeRespostaDaFuncao } from '@central/contratos';
import { criarRecalcularDerivados } from '@central/aplicacao';
import { criarMotorDeDerivadosEmMemoria } from '@central/aplicacao/testes';
import { diaDeTeste, fusoDeTeste, instanteDeTeste } from '@central/dominio/testes';
import { SEM_LIMITES_DA_ROTINA } from '@central/dominio';
import {
  criarManipuladorSemUsuario,
  type DependenciasDaFuncaoSemUsuario,
} from '../_compartilhado/manipuladorSemUsuario.ts';
import type { LinhaDeLog } from '../_compartilhado/log.ts';
import { definirRecalcularDerivados, esquemaDoRecalculoDosDerivados } from './recalcularDerivados.ts';

const CHAVE = 'chave-de-servico-do-motor';
const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
const AGORA = instanteDeTeste('2026-12-09T12:00:00-04:00');

function cenario(inicial: Partial<Parameters<typeof criarMotorDeDerivadosEmMemoria>[0]> = {}) {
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
    ...inicial,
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

  await t.step('as fontes novas abrem os alertas e a execução seguinte os fecha', async () => {
    const c = cenario({
      fontes: {
        mortes: [{ id: 'morte-1', diaFato: diaDeTeste('2026-12-01'), cabecas: 30 }],
        rebanho: 1000,
        estoques: [{ suplementoId: 'suplemento-1', nome: 'Proteinado', saldoSacos: 5, consumoDiarioSacos: 1 }],
        sanidades: [{ itemId: 'item-1', nome: 'Raiva', ano: 2026, mes: 10, aplicada: false }],
        categoriasSemPlanoNoPan: [{ categoriaId: 'categoria-1', nome: 'Garrotes', comPlano: false }],
        limites: { mortalidade: { percentual: 2, janelaDias: 365 }, estoque: { dias: 10 } },
        rotina: { contrato: null, ultimaVisitaConcluida: null, limites: SEM_LIMITES_DA_ROTINA },
      },
    });

    const primeira = await c.chamar(pedido());
    assert.deepEqual(await primeira.json(), {
      ok: true,
      dados: { fazendaId: FAZENDA, alertasAbertos: 6, alertasFechados: 0, fatosRegistrados: 2 },
    });

    c.emMemoria.trocar({
      ultimoLancamentoEm: AGORA,
      acoes: [],
      transferencias: [],
      npsDoTrimestre: 'respondida',
      fontes: {
        mortes: [],
        rebanho: 0,
        estoques: [],
        sanidades: [],
        categoriasSemPlanoNoPan: [],
        limites: null,
        rotina: { contrato: null, ultimaVisitaConcluida: null, limites: SEM_LIMITES_DA_ROTINA },
      },
    });
    const segunda = await c.chamar(pedido());
    assert.deepEqual(await segunda.json(), {
      ok: true,
      dados: { fazendaId: FAZENDA, alertasAbertos: 0, alertasFechados: 6, fatosRegistrados: 0 },
    });
  });

  await t.step('D-727 · o motor grava a nota de saúde e não regrava quando ela não muda', async () => {
    const c = cenario({
      primeiroLancamentoEm: instanteDeTeste('2026-01-05T12:00:00-04:00'),
      notaDoNps: 10,
      indicadores: [{ area: 'rebanho', estado: 'ok', peso: 60 }],
    });

    const primeira = await c.chamar(pedido());
    assert.equal(primeira.status, 200);
    assert.deepEqual(c.emMemoria.saude, {
      situacao: 'calculada',
      nota: 88,
      notaSemSatisfacao: 86,
      faixa: 'verde',
      faixaSemSatisfacao: 'verde',
      areas: { nutricao: 'sem_base', pastagem: 'sem_base', sanidade: 'sem_base', rebanho: 'verde', rotina: 'sem_base' },
      componentes: { alertas: 72, rotina: 79, resultados: 100, satisfacao: 100 },
      regraVersao: '1',
    });
    const escritas = [...c.emMemoria.escritas];

    const segunda = await c.chamar(pedido());
    assert.equal(segunda.status, 200);
    assert.deepEqual(c.emMemoria.escritas, escritas);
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
