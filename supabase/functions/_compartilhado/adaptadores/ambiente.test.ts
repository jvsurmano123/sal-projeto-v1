import assert from 'node:assert/strict';
import { ErroInterno } from '@central/dominio';
import { lerAmbienteDoServidor } from './ambiente.ts';

const URL_DO_SUPABASE_LOCAL = 'http://kong:8000';
const CHAVE_ANONIMA = 'chave-anon-de-teste';

function jwtComPapel(papel: string): string {
  const carga = btoa(JSON.stringify({ role: papel }))
    .replaceAll('=', '')
    .replaceAll('+', '-')
    .replaceAll('/', '_');
  return ['eyJhbGciOiJIUzI1NiJ9', carga, 'assinatura'].join('.');
}

function lerDe(variaveis: Readonly<Record<string, string>>) {
  return () => lerAmbienteDoServidor((nome) => variaveis[nome]);
}

function falhaCom(trecho: string) {
  return (erro: unknown) => erro instanceof ErroInterno && erro.message.includes(trecho);
}

Deno.test('ENG-170 · D-731 · o ambiente do servidor é validado na partida da function', async (t) => {
  await t.step('lê a URL e a chave anônima injetadas pelo runtime, sem espaços nas pontas', () => {
    assert.deepEqual(lerDe({ SUPABASE_URL: ` ${URL_DO_SUPABASE_LOCAL} `, SUPABASE_ANON_KEY: CHAVE_ANONIMA })(), {
      urlDoSupabase: URL_DO_SUPABASE_LOCAL,
      chaveAnonima: CHAVE_ANONIMA,
    });
  });

  await t.step('aceita o projeto na nuvem (https://<projeto>.supabase.co) e a chave anon em JWT', () => {
    const chave = jwtComPapel('anon');
    assert.deepEqual(lerDe({ SUPABASE_URL: 'https://abcdefgh.supabase.co', SUPABASE_ANON_KEY: chave })(), {
      urlDoSupabase: 'https://abcdefgh.supabase.co',
      chaveAnonima: chave,
    });
  });

  await t.step('variável ausente para a partida com o nome dela', () => {
    assert.throws(lerDe({ SUPABASE_URL: URL_DO_SUPABASE_LOCAL }), falhaCom('Falta SUPABASE_ANON_KEY.'));
  });

  await t.step('as duas ausentes aparecem juntas na mesma mensagem', () => {
    assert.throws(lerDe({}), falhaCom('Falta SUPABASE_URL. Falta SUPABASE_ANON_KEY.'));
  });

  await t.step('URL que não é https://<projeto>.supabase.co nem local é recusada', () => {
    assert.throws(
      lerDe({ SUPABASE_URL: 'https://supabase.exemplo.com', SUPABASE_ANON_KEY: CHAVE_ANONIMA }),
      falhaCom('SUPABASE_URL precisa ser https://<projeto>.supabase.co ou um endereço local'),
    );
  });

  await t.step('chave de serviço no lugar da anon é recusada, sem mostrar o valor', () => {
    const chaveDeServico = jwtComPapel('service_role');
    assert.throws(
      lerDe({ SUPABASE_URL: URL_DO_SUPABASE_LOCAL, SUPABASE_ANON_KEY: chaveDeServico }),
      (erro: unknown) =>
        falhaCom('SUPABASE_ANON_KEY recebeu uma chave de serviço')(erro) &&
        erro instanceof Error &&
        !erro.message.includes(chaveDeServico),
    );
  });
});
