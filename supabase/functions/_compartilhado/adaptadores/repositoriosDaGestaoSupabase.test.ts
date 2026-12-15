import assert from 'node:assert/strict';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import {
  criarRepositorioDaEquipeSupabase,
  criarRepositorioDasAcoesSupabase,
  criarRepositorioDasVisitasSupabase,
  criarRepositorioDosAlertasSupabase,
  criarRepositorioDosContratosSupabase,
  criarRepositorioDosPedidosSupabase,
} from './repositoriosDaGestaoSupabase.ts';

const ID = '0190f3a2-7c4e-7a10-9b1d-0000000000d1';

const PESSOA = {
  id: ID,
  fazenda_id: 'f1',
  usuario_id: 'u1',
  versao: 2,
  perfil: 'capataz',
  retiros: ['r1'],
  excecoes: [],
  ativo: true,
};

function cliente(url: string) {
  return criarClienteDoServidor({ urlDoSupabase: url, ...AMBIENTE_DO_POSTGREST_FALSO });
}

function gravacao(registro: { fazendaId: string }) {
  return { chave: ID, autorId: ID, versaoEsperada: 1, comando: { tipo: 'desativar' }, registro };
}

Deno.test('repositórios da gestão no Supabase', async (t) => {
  await t.step('lê a linha do banco com os nomes do domínio e nulo quando não existe', async () => {
    await comPostgrestFalso({ usuario_fazenda: () => Response.json([PESSOA]) }, async (url) => {
      const lida = await criarRepositorioDaEquipeSupabase(cliente(url)).ler(ID);
      assert.deepEqual(lida.ok ? lida.valor?.fazendaId : lida, 'f1');
    });
    const vazio = () => Response.json([]);
    const respostas = { visita: vazio, acao_do_plano: vazio, alerta_da_fazenda: vazio, pedido_de_aprovacao: vazio };
    await comPostgrestFalso(respostas, async (url) => {
      const repositorios = [
        criarRepositorioDasVisitasSupabase(cliente(url)),
        criarRepositorioDasAcoesSupabase(cliente(url)),
        criarRepositorioDosAlertasSupabase(cliente(url)),
        criarRepositorioDosPedidosSupabase(cliente(url)),
      ];
      for (const repositorio of repositorios) assert.deepEqual(await repositorio.ler(ID), { ok: true, valor: null });
    });
  });

  await t.step('D-625 · o contrato é lido com a mensalidade da última versão', async () => {
    const contrato = {
      id: ID,
      cliente_id: 'c1',
      versao: 1,
      inicio: '2027-01-01',
      fim: '2028-01-01',
      renovacao: 'manual',
      fazendas: [{ fazendaId: ID, frequencia: 'mensal' }],
      situacao: 'vigente',
    };
    const respostas = {
      contrato: () => Response.json([contrato]),
      contrato_valor: () => Response.json([{ mensalidade: 9800 }]),
    };
    await comPostgrestFalso(respostas, async (url) => {
      const lido = await criarRepositorioDosContratosSupabase(cliente(url)).ler(ID);
      assert.deepEqual(lido.ok ? lido.valor?.mensalidade : lido, 9800);
    });
  });

  await t.step('ENG-090 · sabe se a chave já foi usada', async () => {
    const respostas = { comando_da_gestao: () => Response.json([{ id: ID }]) };
    await comPostgrestFalso(respostas, async (url) => {
      assert.deepEqual(await criarRepositorioDasAcoesSupabase(cliente(url)).jaGravou(ID), {
        ok: true,
        valor: 'ja_gravou',
      });
    });
  });

  for (const [code, message, codigo] of [
    ['23505', 'chave repetida', 'chave_reutilizada'],
    ['23505', 'contrato_um_vigente_por_cliente_uq', 'registro_recusado'],
    ['40001', 'mudou', 'registro_desatualizado'],
    ['23503', 'de outra fazenda', 'registro_recusado'],
    ['LG005', 'exclusão LGPD nesta fazenda', 'registro_recusado'],
    ['XX000', 'defeito', 'falha_no_servidor'],
  ] as const) {
    await t.step(`o erro ${code} (${message}) do banco vira ${codigo}`, async () => {
      const respostas = { 'rpc/guardar_usuario_fazenda': () => Response.json({ code, message }, { status: 400 }) };
      await comPostgrestFalso(respostas, async (url, pedidos) => {
        const repositorio = criarRepositorioDaEquipeSupabase(cliente(url));
        const lida = { ...gravacao({ fazendaId: 'f1' }) };
        const pessoa = {
          id: ID,
          fazendaId: 'f1',
          usuarioId: 'u1',
          versao: 2,
          perfil: 'capataz' as const,
          retiros: [],
          excecoes: [],
          ativo: true,
        };
        assert.deepEqual(await repositorio.guardar({ ...lida, registro: pessoa }), { ok: false, erro: { codigo } });
        assert.deepEqual(pedidos.at(0)?.corpo, {
          p_chave: ID,
          p_autor_id: ID,
          p_versao_esperada: 1,
          p_conteudo: { tipo: 'desativar' },
          p_linha: {
            id: ID,
            fazenda_id: 'f1',
            usuario_id: 'u1',
            versao: 2,
            perfil: 'capataz',
            retiros: [],
            excecoes: [],
            ativo: true,
          },
        });
      });
    });
  }
});
