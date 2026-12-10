import assert from 'node:assert/strict';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { comporSugestoes } from './sugestoesDoServidor.ts';

const SUGESTAO = '0190f3a2-7c4e-7a10-9b1d-00000000e101';
const AUTOR = '0190f3a2-7c4e-7a10-9b1d-00000000e102';

const LINHA_DA_RPC = {
  criado_em: '2026-12-07T12:00:00Z',
  decidido_em: '2026-12-07T12:30:00Z',
  decidido_por: AUTOR,
  descricao: 'Ajustar a categoria do lote 7',
  destaque: 'nao',
  evento_id: null,
  fazenda_id: '0190f3a2-7c4e-7a10-9b1d-00000000e103',
  id: SUGESTAO,
  motivo: null,
  regra: 'categoria',
  situacao: 'aceita',
  sugestao: 'mudar_categoria',
  titulo: 'Corrigir categoria',
  versao: 7,
};

function ambiente(url: string) {
  return { urlDoSupabase: url, chaveAnonima: 'chave-anonima-de-teste', ...AMBIENTE_DO_POSTGREST_FALSO };
}

Deno.test('T-264 · adaptador das sugestões no Supabase', async (t) => {
  await t.step('a RPC devolve a linha inteira e o adaptador projeta id e versão', async () => {
    await comPostgrestFalso({ 'rpc/decidir_sugestao': () => Response.json(LINHA_DA_RPC) }, async (url) => {
      const servidor = comporSugestoes(ambiente(url));
      const decidida = await servidor.decidir({
        sugestaoId: SUGESTAO,
        decisao: 'aceita',
        motivo: null,
        autorId: AUTOR,
      });

      assert.deepEqual(decidida, { ok: true, valor: { id: SUGESTAO, versao: 7 } });
    });
  });
});
