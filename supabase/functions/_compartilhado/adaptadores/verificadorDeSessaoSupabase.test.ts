import assert from 'node:assert/strict';
import { ErroInterno } from '@central/dominio';
import { criarVerificadorDeSessaoSupabase } from './verificadorDeSessaoSupabase.ts';

const USUARIO_ID = '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70';

function respostaDoAuth(token: string | null): Response {
  if (token === 'Bearer valido') return Response.json({ id: USUARIO_ID, aud: 'authenticated', role: 'authenticated' });
  if (token === 'Bearer quebra') return Response.json({ code: 500, msg: 'falha' }, { status: 500 });
  return Response.json({ code: 403, error_code: 'bad_jwt', msg: 'invalid JWT' }, { status: 403 });
}

async function comAuthFalso(executar: (url: string) => Promise<void>) {
  const servidor = Deno.serve({ hostname: '127.0.0.1', port: 0, onListen: () => undefined }, (requisicao) =>
    new URL(requisicao.url).pathname === '/auth/v1/user'
      ? respostaDoAuth(requisicao.headers.get('authorization'))
      : new Response(null, { status: 404 }),
  );
  try {
    await executar(`http://127.0.0.1:${String(servidor.addr.port)}`);
  } finally {
    await servidor.shutdown();
  }
}

Deno.test('ENG-171 · o verificador de sessão confere o JWT no Auth do Supabase', async (t) => {
  await comAuthFalso(async (url) => {
    const verificar = criarVerificadorDeSessaoSupabase({ urlDoSupabase: url, chaveAnonima: 'chave-anon-de-teste' });

    await t.step('token aceito pelo Auth devolve o id do usuário', async () => {
      assert.deepEqual(await verificar('valido'), { id: USUARIO_ID });
    });

    await t.step('token recusado pelo Auth (4xx) é sessão inválida, não defeito', async () => {
      assert.equal(await verificar('expirado'), undefined);
    });

    await t.step('Auth com defeito (5xx) é defeito do servidor, não falta de sessão', async () => {
      await assert.rejects(() => verificar('quebra'), ErroInterno);
    });
  });
});
