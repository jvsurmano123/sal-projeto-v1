import assert from 'node:assert/strict';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso, type RespostasDoPostgrest } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarRepositorioDeRegioesSupabase } from './regioesSupabase.ts';

const AUTOR = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';
const REGIAO = '0190f3a2-7c4e-7a10-9b1d-0000000000b1';

async function comRepositorio(
  respostas: RespostasDoPostgrest,
  executar: (
    repositorio: ReturnType<typeof criarRepositorioDeRegioesSupabase>,
    pedidos: ReadonlyArray<{ readonly caminho: string; readonly corpo: unknown }>,
  ) => Promise<void>,
) {
  await comPostgrestFalso(respostas, async (url, pedidos) => {
    const ambiente = { urlDoSupabase: url, chaveAnonima: 'anonima', ...AMBIENTE_DO_POSTGREST_FALSO };
    await executar(criarRepositorioDeRegioesSupabase(criarClienteDoServidor(ambiente)), pedidos);
  });
}

const vazio = () => new Response(null, { status: 204 });

Deno.test('B1 · o adaptador das regiões chama as RPCs da diretoria', async (t) => {
  await t.step('criar e renomear passam autor, id e nome às RPCs', async () => {
    await comRepositorio({ 'rpc/criar_regiao': vazio, 'rpc/renomear_regiao': vazio }, async (repositorio, pedidos) => {
      assert.deepEqual(await repositorio.criar(AUTOR, REGIAO, 'Norte'), { ok: true, valor: null });
      assert.deepEqual(await repositorio.renomear(AUTOR, REGIAO, 'Norte e Nordeste'), { ok: true, valor: null });
      assert.deepEqual(
        pedidos.map(({ caminho, corpo }) => ({ caminho, corpo })),
        [
          { caminho: 'rpc/criar_regiao', corpo: { p_autor_id: AUTOR, p_id: REGIAO, p_nome: 'Norte' } },
          { caminho: 'rpc/renomear_regiao', corpo: { p_autor_id: AUTOR, p_id: REGIAO, p_nome: 'Norte e Nordeste' } },
        ],
      );
    });
  });

  await t.step('as recusas do banco viram códigos do domínio', async () => {
    for (const [codigo, esperado] of [
      ['42501', 'acao_fora_do_papel_na_equipe'],
      ['23505', 'registro_recusado'],
      ['P0002', 'registro_nao_encontrado'],
    ] as const) {
      await comRepositorio(
        { 'rpc/renomear_regiao': () => Response.json({ code: codigo, message: 'recusa' }, { status: 400 }) },
        async (repositorio) => {
          assert.deepEqual(await repositorio.renomear(AUTOR, REGIAO, 'Sul'), { ok: false, erro: { codigo: esperado } });
        },
      );
    }
  });

  await t.step('banco fora do ar é falha no servidor, nunca sucesso', async () => {
    await comRepositorio(
      { 'rpc/criar_regiao': () => Response.json({ code: 'XX000', message: 'erro' }, { status: 500 }) },
      async (repositorio) => {
        assert.deepEqual(await repositorio.criar(AUTOR, REGIAO, 'Sul'), {
          ok: false,
          erro: { codigo: 'falha_no_servidor' },
        });
      },
    );
  });
});
