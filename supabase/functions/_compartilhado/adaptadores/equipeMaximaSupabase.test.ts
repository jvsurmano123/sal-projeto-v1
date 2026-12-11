import assert from 'node:assert/strict';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso, type RespostasDoPostgrest } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarRepositorioDaEquipeMaximaSupabase, criarSessoesDoAuthHttp } from './equipeMaximaSupabase.ts';

const PESSOA = '0190f3a2-7c4e-7a10-9b1d-0000000000c1';
const REGIAO = '0190f3a2-7c4e-7a10-9b1d-0000000000b1';
const CHAVE = '0190f3a2-7c4e-7a10-9b1d-0000000000e1';
const AUTOR = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';

async function comRepositorio(
  respostas: RespostasDoPostgrest,
  executar: (
    repositorio: ReturnType<typeof criarRepositorioDaEquipeMaximaSupabase>,
    sessoes: ReturnType<typeof criarSessoesDoAuthHttp>,
    pedidos: ReadonlyArray<{ readonly caminho: string; readonly corpo: unknown }>,
  ) => Promise<void>,
) {
  await comPostgrestFalso(respostas, async (url, pedidos) => {
    const ambiente = { urlDoSupabase: url, chaveAnonima: 'anonima', ...AMBIENTE_DO_POSTGREST_FALSO };
    await executar(
      criarRepositorioDaEquipeMaximaSupabase(criarClienteDoServidor(ambiente)),
      criarSessoesDoAuthHttp(ambiente),
      pedidos,
    );
  });
}

Deno.test('D-942 · o adaptador da equipe Máxima lê, grava e corta as sessões', async (t) => {
  await t.step('lê o membro com os lugares e ignora papel desconhecido', async () => {
    await comRepositorio(
      {
        usuario: () => Response.json({ ativo: false }),
        equipe_maxima: () =>
          Response.json([
            { papel: 'consultor', regiao_id: REGIAO, ativo: true },
            { papel: 'estagiario', regiao_id: null, ativo: true },
          ]),
      },
      async (repositorio) => {
        assert.deepEqual(await repositorio.lerMembro(PESSOA), {
          ok: true,
          valor: { usuarioId: PESSOA, ativo: false, lugares: [{ papel: 'consultor', regiaoId: REGIAO, ativo: true }] },
        });
      },
    );
  });

  await t.step('quem não está na equipe vira nulo', async () => {
    await comRepositorio(
      { usuario: () => Response.json({ ativo: true }), equipe_maxima: () => Response.json([]) },
      async (repositorio) => {
        assert.deepEqual(await repositorio.lerMembro(PESSOA), { ok: true, valor: null });
      },
    );
  });

  await t.step('conta só as diretorias com a pessoa ativa', async () => {
    await comRepositorio(
      {
        equipe_maxima: () => Response.json([{ usuario_id: AUTOR }, { usuario_id: PESSOA }]),
        usuario: () => Response.json([{ id: AUTOR }]),
      },
      async (repositorio) => {
        assert.deepEqual(await repositorio.contarDiretoriasAtivas(), { ok: true, valor: 1 });
      },
    );
  });

  await t.step('grava pela RPC e lê a carteira liberada', async () => {
    await comRepositorio(
      {
        'rpc/gerir_membro_da_equipe_maxima': () => Response.json({ clientes: 3, paraGestor: 2, paraDiretoria: 1 }),
      },
      async (repositorio, _sessoes, pedidos) => {
        const gravado = await repositorio.gravar({
          chave: CHAVE,
          autorId: AUTOR,
          usuarioId: PESSOA,
          comando: { tipo: 'desativar' },
        });
        assert.deepEqual(gravado, { ok: true, valor: { clientes: 3, paraGestor: 2, paraDiretoria: 1 } });
        assert.deepEqual(pedidos[0]?.corpo, {
          p_chave: CHAVE,
          p_autor_id: AUTOR,
          p_usuario_id: PESSOA,
          p_comando: { tipo: 'desativar' },
        });
      },
    );
  });

  await t.step('as recusas do banco viram códigos do domínio', async () => {
    for (const [codigo, esperado] of [
      ['42501', 'fora_do_alcance_na_equipe_maxima'],
      ['23514', 'registro_recusado'],
      ['23505', 'chave_reutilizada'],
      ['P0002', 'registro_nao_encontrado'],
    ] as const) {
      await comRepositorio(
        {
          'rpc/gerir_membro_da_equipe_maxima': () =>
            Response.json({ code: codigo, message: 'recusa' }, { status: 400 }),
        },
        async (repositorio) => {
          const gravado = await repositorio.gravar({
            chave: CHAVE,
            autorId: AUTOR,
            usuarioId: PESSOA,
            comando: { tipo: 'reativar' },
          });
          assert.deepEqual(gravado, { ok: false, erro: { codigo: esperado } });
        },
      );
    }
  });

  await t.step('cortar e devolver as sessões banem e desbanem pela API de administração do Auth', async () => {
    const caminho = `/auth/v1/admin/users/${PESSOA}`;
    await comRepositorio({ [caminho]: () => Response.json({ id: PESSOA }) }, async (_repositorio, sessoes, pedidos) => {
      assert.deepEqual(await sessoes.cortar(PESSOA), { ok: true, valor: null });
      assert.deepEqual(await sessoes.devolver(PESSOA), { ok: true, valor: null });
      assert.deepEqual(
        pedidos.map(({ corpo }) => corpo),
        [{ ban_duration: '876000h' }, { ban_duration: 'none' }],
      );
    });
  });

  await t.step('Auth fora do ar: falha no servidor, nunca sucesso', async () => {
    const caminho = `/auth/v1/admin/users/${PESSOA}`;
    await comRepositorio({ [caminho]: () => new Response('erro', { status: 500 }) }, async (_repositorio, sessoes) => {
      assert.deepEqual(await sessoes.cortar(PESSOA), { ok: false, erro: { codigo: 'falha_no_servidor' } });
    });
  });
});
