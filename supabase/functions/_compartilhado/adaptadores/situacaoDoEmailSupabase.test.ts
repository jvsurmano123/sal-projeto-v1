import assert from 'node:assert/strict';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso, type RespostasDoPostgrest } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { lerSituacaoDoEmailSupabase } from './convitesSupabase.ts';

const PESSOA = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';

async function lerSituacao(respostas: RespostasDoPostgrest, email: string) {
  let lido: Awaited<ReturnType<typeof lerSituacaoDoEmailSupabase>> | undefined;
  let busca = '';
  await comPostgrestFalso(respostas, async (url, pedidos) => {
    const ambiente = { urlDoSupabase: url, chaveAnonima: 'anonima', ...AMBIENTE_DO_POSTGREST_FALSO };
    lido = await lerSituacaoDoEmailSupabase(criarClienteDoServidor(ambiente), email);
    busca = pedidos[0]?.busca.get('email') ?? '';
  });
  return { lido, busca };
}

Deno.test('B1 · D-950 · a situação do e-mail convidado vem do usuário e da equipe Máxima', async (t) => {
  await t.step('e-mail sem usuário é livre, e o curinga do ilike é escapado', async () => {
    const { lido, busca } = await lerSituacao({ usuario: () => Response.json([]) }, 'a_b%c@maxima.com');
    assert.deepEqual(lido, { ok: true, valor: 'livre' });
    assert.equal(busca, 'ilike.a\\_b\\%c@maxima.com');
  });

  await t.step('usuário de fazenda é fazenda', async () => {
    const { lido } = await lerSituacao(
      { usuario: () => Response.json([{ id: PESSOA, tipo: 'fazenda', email: 'X@y.com' }]) },
      'x@y.com',
    );
    assert.deepEqual(lido, { ok: true, valor: 'fazenda' });
  });

  await t.step('usuário da Máxima com lugar ativo na equipe é na_equipe; sem lugar ativo é livre', async () => {
    const ativo = await lerSituacao(
      {
        usuario: () => Response.json([{ id: PESSOA, tipo: 'maxima', email: 'x@y.com' }]),
        equipe_maxima: () => Response.json([{ usuario_id: PESSOA }]),
      },
      'x@y.com',
    );
    assert.deepEqual(ativo.lido, { ok: true, valor: 'na_equipe' });
    const inativo = await lerSituacao(
      {
        usuario: () => Response.json([{ id: PESSOA, tipo: 'maxima', email: 'x@y.com' }]),
        equipe_maxima: () => Response.json([]),
      },
      'x@y.com',
    );
    assert.deepEqual(inativo.lido, { ok: true, valor: 'livre' });
  });

  await t.step('o curinga * do PostgREST não vira oráculo: só conta o e-mail idêntico', async () => {
    const { lido } = await lerSituacao(
      { usuario: () => Response.json([{ id: PESSOA, tipo: 'fazenda', email: 'joana@fazenda.com' }]) },
      'j*@fazenda.com',
    );
    assert.deepEqual(lido, { ok: true, valor: 'livre' });
  });

  await t.step('banco fora do ar é falha no servidor', async () => {
    const { lido } = await lerSituacao(
      { usuario: () => Response.json({ code: 'XX000', message: 'erro' }, { status: 500 }) },
      'x@y.com',
    );
    assert.deepEqual(lido, { ok: false, erro: { codigo: 'falha_no_servidor' } });
  });
});
