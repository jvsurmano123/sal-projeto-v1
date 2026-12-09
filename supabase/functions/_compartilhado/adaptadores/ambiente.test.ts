import assert from 'node:assert/strict';
import { ErroInterno } from '@central/dominio';
import { lerAmbienteDoRastreio, lerAmbienteDoServidor } from './ambiente.ts';

const URL_DO_SUPABASE_LOCAL = 'http://kong:8000';
const CHAVE_ANONIMA = 'chave-anon-de-teste';
const CHAVE_DE_SERVICO = 'chave-de-servico-de-teste';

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

const COMPLETO = {
  SUPABASE_URL: URL_DO_SUPABASE_LOCAL,
  SUPABASE_ANON_KEY: CHAVE_ANONIMA,
  SUPABASE_SERVICE_ROLE_KEY: CHAVE_DE_SERVICO,
};

Deno.test('ENG-170 · D-731 · o ambiente do servidor é validado na partida da function', async (t) => {
  await t.step('lê a URL, a chave anônima e a chave de serviço injetadas pelo runtime, sem espaços nas pontas', () => {
    assert.deepEqual(lerDe({ ...COMPLETO, SUPABASE_URL: ` ${URL_DO_SUPABASE_LOCAL} ` })(), {
      urlDoSupabase: URL_DO_SUPABASE_LOCAL,
      chaveAnonima: CHAVE_ANONIMA,
      chaveDeServico: CHAVE_DE_SERVICO,
    });
  });

  await t.step('aceita o projeto na nuvem (https://<projeto>.supabase.co) e a chave anon em JWT', () => {
    const chave = jwtComPapel('anon');
    assert.deepEqual(lerDe({ ...COMPLETO, SUPABASE_URL: 'https://abcdefgh.supabase.co', SUPABASE_ANON_KEY: chave })(), {
      urlDoSupabase: 'https://abcdefgh.supabase.co',
      chaveAnonima: chave,
      chaveDeServico: CHAVE_DE_SERVICO,
    });
  });

  await t.step('variável ausente para a partida com o nome dela', () => {
    assert.throws(
      lerDe({ SUPABASE_URL: URL_DO_SUPABASE_LOCAL, SUPABASE_SERVICE_ROLE_KEY: CHAVE_DE_SERVICO }),
      falhaCom('Falta SUPABASE_ANON_KEY.'),
    );
  });

  await t.step('ENG-072 · sem a chave de serviço a function não sobe, porque só ela grava depois de autorizar', () => {
    assert.throws(
      lerDe({ SUPABASE_URL: URL_DO_SUPABASE_LOCAL, SUPABASE_ANON_KEY: CHAVE_ANONIMA }),
      falhaCom('Falta SUPABASE_SERVICE_ROLE_KEY.'),
    );
  });

  await t.step('todas as ausentes aparecem juntas na mesma mensagem', () => {
    assert.throws(lerDe({}), falhaCom('Falta SUPABASE_URL. Falta SUPABASE_ANON_KEY. Falta SUPABASE_SERVICE_ROLE_KEY.'));
  });

  await t.step('URL que não é https://<projeto>.supabase.co nem local é recusada', () => {
    assert.throws(
      lerDe({ ...COMPLETO, SUPABASE_URL: 'https://supabase.exemplo.com' }),
      falhaCom('SUPABASE_URL precisa ser https://<projeto>.supabase.co ou um endereço local'),
    );
  });

  await t.step('chave de serviço no lugar da anon é recusada, sem mostrar o valor', () => {
    const chaveDeServico = jwtComPapel('service_role');
    assert.throws(
      lerDe({ ...COMPLETO, SUPABASE_ANON_KEY: chaveDeServico }),
      (erro: unknown) =>
        falhaCom('SUPABASE_ANON_KEY recebeu uma chave de serviço')(erro) &&
        erro instanceof Error &&
        !erro.message.includes(chaveDeServico),
    );
  });
});

Deno.test('ENG-152 · D-1000 · o rastreio do servidor lê o DSN opcional, o ambiente e a versão', async (t) => {
  const lerRastreio = (variaveis: Readonly<Record<string, string>>) => lerAmbienteDoRastreio((nome) => variaveis[nome]);

  await t.step('sem SENTRY_DSN o rastreio fica desligado', () => {
    assert.deepEqual(lerRastreio({}), { ambiente: 'producao', versao: 'local' });
  });

  await t.step('lê o DSN, o ambiente de homologação e a versão do commit, sem espaços nas pontas', () => {
    assert.deepEqual(
      lerRastreio({
        SENTRY_DSN: ' https://chave@o1.ingest.sentry.io/2 ',
        SENTRY_ENVIRONMENT: ' homologacao ',
        SENTRY_RELEASE: ' 4ff4d981 ',
      }),
      { dsn: 'https://chave@o1.ingest.sentry.io/2', ambiente: 'homologacao', versao: '4ff4d981' },
    );
  });

  await t.step('ambiente desconhecido cai em produção', () => {
    assert.equal(lerRastreio({ SENTRY_ENVIRONMENT: 'staging' }).ambiente, 'producao');
  });
});
