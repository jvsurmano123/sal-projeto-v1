import assert from 'node:assert/strict';
import { ErroInterno } from '@central/dominio';
import { criarVerificadorDeSessaoSupabase, nivelDaSessaoNoToken } from './verificadorDeSessaoSupabase.ts';

const USUARIO_ID = '0190f3a2-7c4e-7a10-9b1d-2f3c4d5e6f70';

function base64url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function jwtCom(carga: Record<string, unknown>): string {
  return `${base64url('{"alg":"HS256","typ":"JWT"}')}.${base64url(JSON.stringify(carga))}.assinatura`;
}

const TOKEN_AAL2 = jwtCom({
  sub: USUARIO_ID,
  role: 'authenticated',
  aal: 'aal2',
  user_metadata: { nome: 'Conceição' },
});
const TOKEN_AAL1 = jwtCom({ sub: USUARIO_ID, role: 'authenticated', aal: 'aal1' });
const TOKENS_ACEITOS = new Set([`Bearer ${TOKEN_AAL2}`, `Bearer ${TOKEN_AAL1}`, 'Bearer valido']);

function respostaDoAuth(token: string | null): Response {
  if (token !== null && TOKENS_ACEITOS.has(token))
    return Response.json({ id: USUARIO_ID, aud: 'authenticated', role: 'authenticated' });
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

    await t.step('D-740 · token aceito pelo Auth devolve o id do usuário e o nível da sessão', async () => {
      assert.deepEqual(await verificar(TOKEN_AAL2), { id: USUARIO_ID, nivelDaSessao: 'aal2' });
      assert.deepEqual(await verificar(TOKEN_AAL1), { id: USUARIO_ID, nivelDaSessao: 'aal1' });
    });

    await t.step('token recusado pelo Auth (4xx) é sessão inválida, não defeito', async () => {
      assert.equal(await verificar('expirado'), undefined);
    });

    await t.step('Auth com defeito (5xx) é defeito do servidor, não falta de sessão', async () => {
      await assert.rejects(() => verificar('quebra'), ErroInterno);
    });
  });
});

Deno.test('D-740 · o nível da sessão vem do aal do JWT, e na dúvida é aal1', async (t) => {
  await t.step('aal2 só quando o JWT diz aal2', () => {
    assert.equal(nivelDaSessaoNoToken(TOKEN_AAL2), 'aal2');
    assert.equal(nivelDaSessaoNoToken(TOKEN_AAL1), 'aal1');
  });

  await t.step('JWT sem aal, com aal estranho ou que não se lê vale como aal1', () => {
    assert.equal(nivelDaSessaoNoToken(jwtCom({ sub: USUARIO_ID })), 'aal1');
    assert.equal(nivelDaSessaoNoToken(jwtCom({ sub: USUARIO_ID, aal: 'AAL2' })), 'aal1');
    assert.equal(nivelDaSessaoNoToken('valido'), 'aal1');
    assert.equal(nivelDaSessaoNoToken('a.%%%.c'), 'aal1');
    assert.equal(nivelDaSessaoNoToken(`a.${base64url('[1]')}.c`), 'aal1');
  });
});
