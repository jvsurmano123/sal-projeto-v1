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

Deno.test('D-951 · reenvio de sugestão já fechada', async (t) => {
  await t.step('decidir de novo ou mexer em marca já tratada volta como sugestao_ja_decidida', async () => {
    const recusa = (mensagem: string) => () => Response.json({ code: '23514', message: mensagem }, { status: 400 });
    await comPostgrestFalso(
      {
        'rpc/decidir_sugestao_pela_fazenda': recusa('sugestao_ja_decidida: a sugestão não está aguardando a fazenda'),
        'rpc/descartar_marca_do_consultor': recusa('sugestao_ja_tratada: a marca já virou sugestão ou foi descartada'),
        'rpc/enviar_sugestao_do_consultor': recusa('valor_sugerido_obrigatorio: informe os sacos corretos'),
      },
      async (url) => {
        const repositorio = criarRepositorioDasSugestoesSupabase(criarClienteDoServidor(ambiente(url)));
        assert.deepEqual(await repositorio.decidir(DECISAO), { ok: false, erro: { codigo: 'sugestao_ja_decidida' } });
        assert.deepEqual(
          await repositorio.descartar({ fazendaId: FAZENDA, sugestaoId: SUGESTAO, motivo: 'conferi', autorId: AUTOR }),
          { ok: false, erro: { codigo: 'sugestao_ja_decidida' } },
        );
        assert.deepEqual(
          await repositorio.enviarDoConsultor({
            fazendaId: FAZENDA,
            sugestaoId: SUGESTAO,
            eventoId: null,
            sacos: null,
            motivo: null,
            autorId: AUTOR,
          }),
          { ok: false, erro: { codigo: 'sugestao_recusada_pelo_banco' } },
        );
      },
    );
  });
});
