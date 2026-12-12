import { describe, expect, it } from 'vitest';
import { validarConfigSupabase } from '../../../../scripts/verificar-env.mjs';
import { AMBIENTES, lerAmbiente, lerNomeDoAmbiente } from './ambiente';

const COMPLETO = {
  VITE_SUPABASE_URL: ' http://127.0.0.1:54321 ',
  VITE_SUPABASE_ANON_KEY: 'chave-publica-de-teste',
  VITE_ENDERECO_DO_APP_ATUAL: 'https://app-atual.maxima.test/',
};

function jwtComPapel(papel: string): string {
  const carga = btoa(JSON.stringify({ role: papel }))
    .replaceAll('=', '')
    .replaceAll('+', '-')
    .replaceAll('/', '_');
  return ['eyJhbGciOiJIUzI1NiJ9', carga, 'assinatura'].join('.');
}

describe('ENG-082 · ENG-170 · a Central lê o endereço do Supabase e do app atual do ambiente do build', () => {
  it('lê as três variáveis, sem espaços nas pontas', () => {
    expect(lerAmbiente(COMPLETO)).toEqual({
      supabase: { url: 'http://127.0.0.1:54321', chavePublica: 'chave-publica-de-teste' },
      enderecoDoAppAtual: 'https://app-atual.maxima.test/',
      nome: 'homologacao',
      rastreio: { ambiente: 'homologacao', versao: 'local' },
    });
  });

  it('aceita o projeto na nuvem com a chave anon em JWT e a publishable', () => {
    const nuvem = { ...COMPLETO, VITE_SUPABASE_URL: 'https://abcdefgh.supabase.co' };
    expect(lerAmbiente({ ...nuvem, VITE_SUPABASE_ANON_KEY: jwtComPapel('anon') }).supabase.url).toBe(
      'https://abcdefgh.supabase.co',
    );
    expect(lerAmbiente({ ...nuvem, VITE_SUPABASE_ANON_KEY: 'sb_publishable_abc' }).supabase.chavePublica).toBe(
      'sb_publishable_abc',
    );
  });
});

describe('D-731 · ENG-170 · sem variável o app para na partida dizendo qual falta', () => {
  it.each(['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'VITE_ENDERECO_DO_APP_ATUAL'])(
    'sem %s, falha dizendo qual falta',
    (nome) => {
      expect(() => lerAmbiente({ ...COMPLETO, [nome]: '  ' })).toThrow(`Falta ${nome}.`);
      expect(() => lerAmbiente({ ...COMPLETO, [nome]: undefined })).toThrow(`Falta ${nome}.`);
    },
  );

  it('sem nenhuma, lista todas na mesma mensagem e aponta o .env.example', () => {
    expect(() => lerAmbiente({})).toThrow(
      'Ambiente da Central inválido. Falta VITE_SUPABASE_URL. Falta VITE_SUPABASE_ANON_KEY. Falta VITE_ENDERECO_DO_APP_ATUAL. Veja apps/central/.env.example e apps/central/README.md.',
    );
  });

  it('valor de exemplo do .env.example é recusado', () => {
    expect(() =>
      lerAmbiente({
        VITE_SUPABASE_URL: 'https://SEU-PROJETO.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'sua-anon-key',
        VITE_ENDERECO_DO_APP_ATUAL: 'https://SEU-APP-ATUAL.vercel.app/',
      }),
    ).toThrow(
      'VITE_SUPABASE_URL ainda está com o valor de exemplo do .env.example. VITE_SUPABASE_ANON_KEY ainda está com o valor de exemplo do .env.example. VITE_ENDERECO_DO_APP_ATUAL ainda está com o valor de exemplo do .env.example.',
    );
  });
});

describe('ENG-170 · a chave service_role/sb_secret_ nunca vai para o front-end', () => {
  it.each([
    ['sb_secret_', 'sb_secret_super_secreta_123'],
    ['JWT service_role', jwtComPapel('service_role')],
  ])('chave %s é recusada sem mostrar o valor', (_tipo, chave) => {
    expect(() => lerAmbiente({ ...COMPLETO, VITE_SUPABASE_ANON_KEY: chave })).toThrow(
      'VITE_SUPABASE_ANON_KEY recebeu uma chave de serviço (service_role/secret)',
    );
    expect(() => lerAmbiente({ ...COMPLETO, VITE_SUPABASE_ANON_KEY: chave })).not.toThrow(chave);
  });
});

describe('D-731 · a URL do Supabase é https://<projeto>.supabase.co ou local', () => {
  it.each(['https://supabase.exemplo.com', 'https://abc.supabase.co.exemplo.com', 'ftp://localhost'])(
    'recusa %s',
    (url) => {
      expect(() => lerAmbiente({ ...COMPLETO, VITE_SUPABASE_URL: url })).toThrow(/VITE_SUPABASE_URL precisa/);
    },
  );

  it('recusa o projeto na nuvem sem https', () => {
    expect(() => lerAmbiente({ ...COMPLETO, VITE_SUPABASE_URL: 'http://abc.supabase.co' })).toThrow(
      'VITE_SUPABASE_URL precisa começar com https://.',
    );
  });

  it('recusa texto que não é URL', () => {
    expect(() => lerAmbiente({ ...COMPLETO, VITE_SUPABASE_URL: 'abc.supabase.co' })).toThrow(
      'VITE_SUPABASE_URL não é uma URL válida.',
    );
  });

  it.each(['http://localhost:54321', 'http://127.0.0.1:54321', 'https://localhost'])('aceita o local %s', (url) => {
    expect(lerAmbiente({ ...COMPLETO, VITE_SUPABASE_URL: url }).supabase.url).toBe(url);
  });

  it('o endereço do app atual precisa de https fora do computador local', () => {
    expect(() => lerAmbiente({ ...COMPLETO, VITE_ENDERECO_DO_APP_ATUAL: 'http://app.maxima.test/' })).toThrow(
      'VITE_ENDERECO_DO_APP_ATUAL precisa começar com https://.',
    );
    expect(lerAmbiente({ ...COMPLETO, VITE_ENDERECO_DO_APP_ATUAL: 'http://localhost:5173/' }).enderecoDoAppAtual).toBe(
      'http://localhost:5173/',
    );
  });
});

describe('D-731 · issue 211 · as regras do Supabase são as mesmas do scripts/verificar-env.mjs do app atual', () => {
  it.each([
    ['https://abcdefgh.supabase.co', 'chave-publica'],
    ['http://localhost:54321', 'chave-publica'],
    ['http://127.0.0.1:54321', 'chave-publica'],
    ['https://abcdefgh.supabase.co', 'sb_secret_x'],
    ['https://abcdefgh.supabase.co', jwtComPapel('service_role')],
    ['https://abcdefgh.supabase.co', jwtComPapel('anon')],
    ['http://abcdefgh.supabase.co', 'chave-publica'],
    ['https://exemplo.com', 'chave-publica'],
    ['não é url', 'chave-publica'],
    ['https://SEU-PROJETO.supabase.co', 'chave-publica'],
    ['https://abcdefgh.supabase.co', 'sua-anon-key'],
    ['', 'chave-publica'],
    ['https://abcdefgh.supabase.co', ''],
  ])('%s com a chave %s: mesma decisão nos dois', (url, chave) => {
    const aceitaNaCentral = (() => {
      try {
        lerAmbiente({ ...COMPLETO, VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: chave });
        return true;
      } catch {
        return false;
      }
    })();
    expect(aceitaNaCentral).toBe(validarConfigSupabase(url, chave).ok);
  });
});

describe('D-997 · A3 · VITE_AMBIENTE diz se o build é a produção ou a homologação', () => {
  it('sem a variável, o build de produção conta como produção e o de desenvolvimento como homologação', () => {
    expect(lerNomeDoAmbiente({ PROD: true })).toBe('producao');
    expect(lerNomeDoAmbiente({ PROD: false })).toBe('homologacao');
    expect(lerNomeDoAmbiente({ VITE_AMBIENTE: '' })).toBe('homologacao');
    expect(lerNomeDoAmbiente({ VITE_AMBIENTE: '   ' })).toBe('homologacao');
    expect(lerAmbiente({ ...COMPLETO, PROD: true }).nome).toBe('producao');
  });

  it.each(AMBIENTES)('aceita %s, sem espaços nas pontas, e leva o mesmo nome ao rastreio', (nome) => {
    expect(lerNomeDoAmbiente({ VITE_AMBIENTE: nome })).toBe(nome);
    expect(lerNomeDoAmbiente({ VITE_AMBIENTE: ` ${nome} ` })).toBe(nome);
    expect(lerAmbiente({ ...COMPLETO, VITE_AMBIENTE: nome }).nome).toBe(nome);
    expect(lerAmbiente({ ...COMPLETO, VITE_AMBIENTE: nome }).rastreio?.ambiente).toBe(nome);
  });

  it.each(['producão', 'homolog', 'local', 'true', 'HOMOLOGACAO', 'staging'])(
    'recusa "%s", dizendo os ambientes aceitos e sem aceitar o valor por engano',
    (valor) => {
      expect(() => lerNomeDoAmbiente({ VITE_AMBIENTE: valor })).toThrow(
        `VITE_AMBIENTE recebeu "${valor}", que não é um ambiente conhecido. Use producao ou homologacao. Veja apps/central/.env.example.`,
      );
      expect(() => lerAmbiente({ ...COMPLETO, VITE_AMBIENTE: valor })).toThrow('VITE_AMBIENTE');
    },
  );
});

describe('ENG-152 · D-1000 · o DSN do Sentry é opcional e o ambiente separa homologação de produção', () => {
  it('sem VITE_SENTRY_DSN o rastreio fica sem destino', () => {
    expect(lerAmbiente(COMPLETO).rastreio?.dsn).toBeUndefined();
  });

  it('lê o DSN e o ambiente declarado, sem espaços nas pontas', () => {
    const lido = lerAmbiente({
      ...COMPLETO,
      VITE_SENTRY_DSN: ' https://chave@o1.ingest.sentry.io/2 ',
      VITE_AMBIENTE: 'producao',
      VITE_VERSAO_DO_APP: '4ff4d98',
    });

    expect(lido.rastreio).toEqual({
      dsn: 'https://chave@o1.ingest.sentry.io/2',
      ambiente: 'producao',
      versao: '4ff4d98',
    });
  });

  it('sem VITE_AMBIENTE, o build de produção conta como produção', () => {
    expect(lerAmbiente({ ...COMPLETO, PROD: true }).rastreio?.ambiente).toBe('producao');
    expect(lerAmbiente({ ...COMPLETO, PROD: false }).rastreio?.ambiente).toBe('homologacao');
  });
});

describe('D5 · a chave pública do push é opcional', () => {
  it('sem VITE_PUSH_CHAVE_PUBLICA o push fica indisponível', () => {
    expect(lerAmbiente(COMPLETO).chavePublicaDoPush).toBeUndefined();
    expect(lerAmbiente({ ...COMPLETO, VITE_PUSH_CHAVE_PUBLICA: '  ' }).chavePublicaDoPush).toBeUndefined();
  });

  it('lê a chave em base64url', () => {
    const chave = `B${'A'.repeat(86)}`;
    expect(lerAmbiente({ ...COMPLETO, VITE_PUSH_CHAVE_PUBLICA: ` ${chave} ` }).chavePublicaDoPush).toBe(chave);
  });

  it('recusa chave fora do formato', () => {
    expect(() => lerAmbiente({ ...COMPLETO, VITE_PUSH_CHAVE_PUBLICA: 'curta+/=' })).toThrow(/VITE_PUSH_CHAVE_PUBLICA/);
  });
});
