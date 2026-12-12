import assert from 'node:assert/strict';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso, type PedidoRecebido } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { lerComplementosDoPbcNoServidor } from './complementosDoPbcNoServidor.ts';

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
const OPERACAO = '0190f3a2-7c4e-7a10-9b1d-0000000000a1';
const PASTO = '0190f3a2-7c4e-7a10-9b1d-0000000000b1';
const PEDIDO = { fazendaId: FAZENDA, versaoDoPan: null, mes: 12, modoDosReais: 'nao_ver', anoDoPlano: 2027 } as const;

function cliente(url: string) {
  return criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
}

function eventos(execucoes: ReadonlyArray<unknown>) {
  return (pedido: PedidoRecebido) =>
    Response.json(pedido.busca.get('tipo') === 'eq.chuva' ? [] : execucoes.map((payload) => ({ payload })));
}

const VIGENTES = () => Response.json([{ operacao_id: OPERACAO, mes: 12, pasto_id: PASTO, area_ha: 10 }]);
const EXECUCAO = { operacaoId: OPERACAO, pastoId: PASTO, areaFeitaHa: 4, quantidadeKg: 200 };

Deno.test('D-043 · E12 · os tratos do PBC no servidor nunca viram 0 ha inventado', async (t) => {
  await t.step('a falha na leitura dos tratos propaga, em vez de virar 0 ha planejado e executado', async () => {
    await comPostgrestFalso(
      {
        documento: () => Response.json(null),
        trato_operacao_vigente: () => Response.json({ message: 'falhou' }, { status: 503 }),
        evento: eventos([]),
      },
      async (url) => {
        const lidos = await lerComplementosDoPbcNoServidor(cliente(url), PEDIDO);
        assert.equal(lidos.ok, false);
      },
    );
  });

  await t.step('rascunho dos tratos ilegível vira sem base (null), e não 0 ha', async () => {
    await comPostgrestFalso(
      {
        documento: () => Response.json({ id: 'documento-1', documento_versao: [{ estado: 'rascunho', entrada: {} }] }),
        trato_operacao_vigente: VIGENTES,
        evento: eventos([EXECUCAO]),
      },
      async (url) => {
        const lidos = await lerComplementosDoPbcNoServidor(cliente(url), PEDIDO);
        assert.ok(lidos.ok);
        assert.equal(lidos.valor.tratosDoMes, null);
      },
    );
  });

  await t.step('com o plano vigente e a execução lidos, o mês traz as áreas de verdade', async () => {
    await comPostgrestFalso(
      { documento: () => Response.json(null), trato_operacao_vigente: VIGENTES, evento: eventos([EXECUCAO]) },
      async (url) => {
        const lidos = await lerComplementosDoPbcNoServidor(cliente(url), PEDIDO);
        assert.ok(lidos.ok);
        assert.deepEqual(lidos.valor.tratosDoMes, { planejada: 10, executada: 4 });
      },
    );
  });
});
