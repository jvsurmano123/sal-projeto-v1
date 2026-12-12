import assert from 'node:assert/strict';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarRepositorioDasSugestoesSupabase } from './sugestoesDoServidor.ts';

const SUGESTAO = '0190f3a2-7c4e-7a10-9b1d-00000000e101';
const AUTOR = '0190f3a2-7c4e-7a10-9b1d-00000000e102';
const FAZENDA = '0190f3a2-7c4e-7a10-9b1d-00000000e103';
const CORRECAO = '0190f3a2-7c4e-7a10-9b1d-00000000e104';

function ambiente(url: string) {
  return { urlDoSupabase: url, chaveAnonima: 'chave-anonima-de-teste', ...AMBIENTE_DO_POSTGREST_FALSO };
}

const DECISAO = {
  fazendaId: FAZENDA,
  sugestaoId: SUGESTAO,
  decisao: 'aceita' as const,
  motivo: null,
  autorId: AUTOR,
  correcaoId: CORRECAO,
  efeitos: null,
  agregados: [],
  sequencia: 3,
  decididoEm: '2026-12-10T12:00:00.000Z',
};

Deno.test('D-951 · adaptador das sugestões no Supabase', async (t) => {
  await t.step('a decisão aceita devolve id e versão; refazer volta como refazer', async () => {
    let respostas = [
      { situacao: 'aceita', id: SUGESTAO, versao: 4, correcaoEventoId: CORRECAO },
      { situacao: 'refazer' },
    ];
    await comPostgrestFalso(
      {
        'rpc/decidir_sugestao_pela_fazenda': () => {
          const [primeira, ...resto] = respostas;
          respostas = resto;
          return Response.json(primeira);
        },
      },
      async (url) => {
        const repositorio = criarRepositorioDasSugestoesSupabase(criarClienteDoServidor(ambiente(url)));
        assert.deepEqual(await repositorio.decidir(DECISAO), { ok: true, valor: { id: SUGESTAO, versao: 4 } });
        assert.deepEqual(await repositorio.decidir(DECISAO), { ok: true, valor: 'refazer' });
      },
    );
  });

  await t.step('sem permissão no banco vira sem_permissao', async () => {
    await comPostgrestFalso(
      {
        'rpc/decidir_sugestao_pela_fazenda': () =>
          Response.json({ code: '42501', message: 'sugestao_so_admin_ou_gerente' }, { status: 403 }),
      },
      async (url) => {
        const repositorio = criarRepositorioDasSugestoesSupabase(criarClienteDoServidor(ambiente(url)));
        assert.deepEqual(await repositorio.decidir(DECISAO), { ok: false, erro: { codigo: 'sem_permissao' } });
      },
    );
  });
});
