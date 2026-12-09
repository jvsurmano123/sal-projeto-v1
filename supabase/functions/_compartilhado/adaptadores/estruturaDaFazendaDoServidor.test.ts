import assert from 'node:assert/strict';
import { AMBIENTE_DO_POSTGREST_FALSO, comPostgrestFalso } from '../testes/postgrestFalso.ts';
import { comporEstrutura } from './estruturaDaFazendaDoServidor.ts';

const FAZENDA = '0a000000-0000-4000-8000-0000000000f1';
const RETIRO = '0a000000-0000-4000-8000-0000000000e1';
const PLUVIOMETRO = '0a000000-0000-4000-8000-0000000000d1';
const AUTOR = '0a000000-0000-4000-8000-0000000000a1';

function ambiente(url: string) {
  return { urlDoSupabase: url, chaveAnonima: 'anonima-de-teste', ...AMBIENTE_DO_POSTGREST_FALSO };
}

Deno.test('E8.2 · estrutura da fazenda no Supabase', async (t) => {
  await t.step('D-829 · nome repetido no retiro vira nome_repetido, não conflito de versão', async () => {
    await comPostgrestFalso(
      {
        'rpc/guardar_pluviometro': () =>
          Response.json(
            { code: '23P01', message: 'já existe pluviômetro ativo com esse nome no retiro' },
            { status: 409 },
          ),
      },
      async (url) => {
        const { estrutura } = comporEstrutura(ambiente(url));
        const resultado = await estrutura.executar({
          id: PLUVIOMETRO,
          autorId: AUTOR,
          pedido: {
            tipo: 'salvar_pluviometro',
            fazendaId: FAZENDA,
            retiroId: RETIRO,
            nome: 'Pluviômetro da sede',
            modo: 'criar',
          },
        });
        assert.deepEqual(resultado, { ok: false, erro: { codigo: 'nome_repetido' } });
      },
    );
  });
});
