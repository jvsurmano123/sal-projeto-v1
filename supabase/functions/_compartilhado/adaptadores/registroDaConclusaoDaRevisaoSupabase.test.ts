import assert from 'node:assert/strict';
import { ErroInterno, paraInstante } from '@central/dominio';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarRegistroDaConclusaoDaRevisaoSupabase } from './registroDaConclusaoDaRevisaoSupabase.ts';

const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-0000000000fa';
const REVISOR = '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70';
const CONCLUIDA_EM = '2027-01-10T16:00:00+00:00';
const PEDIDO = { fazendaId: FAZENDA, revisorId: REVISOR, concluidaEm: paraInstante(Date.parse(CONCLUIDA_EM)) };
const ROTA = 'rpc/concluir_revisao_da_importacao';

function registro(url: string) {
  return criarRegistroDaConclusaoDaRevisaoSupabase(
    criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO }),
  );
}

Deno.test('D-830 · D-216 · registro da conclusão da revisão da importação no Supabase', async (t) => {
  await t.step('chama a função do banco com a fazenda, o revisor e o instante, e lê a conclusão', async () => {
    const resposta = { situacao: 'concluida', revisor_id: REVISOR, concluida_em: CONCLUIDA_EM };
    await comPostgrestFalso({ [ROTA]: () => Response.json(resposta) }, async (url, pedidos) => {
      const concluida = await registro(url).concluirRevisao(PEDIDO);

      assert.deepEqual(concluida, {
        ok: true,
        valor: { tipo: 'concluida', revisorId: REVISOR, concluidaEm: PEDIDO.concluidaEm },
      });
      assert.deepEqual(pedidos.at(0)?.corpo, {
        p_fazenda_id: FAZENDA,
        p_revisor_id: REVISOR,
        p_concluida_em: '2027-01-10T16:00:00.000Z',
      });
    });
  });

  await t.step('com pendências e sem importação, devolve o que o banco disse', async () => {
    await comPostgrestFalso({ [ROTA]: () => Response.json({ situacao: 'com_pendencias', faltam: 4 }) }, async (url) => {
      assert.deepEqual(await registro(url).concluirRevisao(PEDIDO), {
        ok: true,
        valor: { tipo: 'com_pendencias', faltam: 4 },
      });
    });
    await comPostgrestFalso({ [ROTA]: () => Response.json({ situacao: 'sem_importacao' }) }, async (url) => {
      assert.deepEqual(await registro(url).concluirRevisao(PEDIDO), { ok: true, valor: { tipo: 'sem_importacao' } });
    });
  });

  await t.step('situação desconhecida é defeito, não conclusão inventada', async () => {
    await comPostgrestFalso({ [ROTA]: () => Response.json({ situacao: 'talvez' }) }, async (url) => {
      await assert.rejects(registro(url).concluirRevisao(PEDIDO), ErroInterno);
    });
  });

  await t.step('erro do banco vira falha no servidor', async () => {
    await comPostgrestFalso(
      { [ROTA]: () => Response.json({ code: 'XX000', message: 'falhou' }, { status: 500 }) },
      async (url) => {
        assert.deepEqual(await registro(url).concluirRevisao(PEDIDO), {
          ok: false,
          erro: { codigo: 'falha_no_servidor' },
        });
      },
    );
  });
});
