import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  ARQUIVO_DO_SEED,
  SENHA_LOCAL_DO_SEED,
  URL_LOCAL_PADRAO,
  USUARIOS_DO_SEED,
  conferirLogin,
  semear,
  validarUrlLocal,
} from '../../scripts/semear-banco.mjs';

const raiz = resolve(__dirname, '../..');
const script = resolve(raiz, 'scripts/semear-banco.mjs');
const sql = readFileSync(resolve(raiz, ARQUIVO_DO_SEED), 'utf8');

function rodar(env: Record<string, string>) {
  return spawnSync(process.execPath, [script], {
    cwd: raiz,
    env: { PATH: '', ...env },
    encoding: 'utf8',
  });
}

describe('ENG-082 · pnpm banco:semear só roda no banco local (#207)', () => {
  it('o comando existe e aponta para o script', () => {
    const pkg = JSON.parse(readFileSync(resolve(raiz, 'package.json'), 'utf8'));
    expect(pkg.scripts['banco:semear']).toBe('node scripts/semear-banco.mjs');
  });

  it('aceita o Supabase local padrão e os endereços de loopback', () => {
    expect(validarUrlLocal(URL_LOCAL_PADRAO)).toEqual({
      ok: true,
      destino: '127.0.0.1:54322/postgres',
      conexao: { host: '127.0.0.1', porta: '54322', usuario: 'postgres', senha: 'postgres', banco: 'postgres' },
    });
    expect(validarUrlLocal('postgresql://postgres:postgres@localhost:54322/postgres').ok).toBe(true);
    expect(validarUrlLocal('postgres://postgres:postgres@[::1]:5432/postgres').ok).toBe(true);
  });

  it.each([
    ['projeto na nuvem', 'postgresql://postgres:senha@db.abcdefghij.supabase.co:5432/postgres'],
    ['pooler da nuvem', 'postgresql://postgres.abcdefghij:senha@aws-0-sa-east-1.pooler.supabase.com:6543/postgres'],
    ['IP de outra máquina', 'postgresql://postgres:postgres@10.0.0.5:54322/postgres'],
    ['nome parecido com local', 'postgresql://postgres:postgres@localhost.exemplo.com:5432/postgres'],
    ['vários hosts', 'postgresql://postgres:postgres@127.0.0.1,db.abcdefghij.supabase.co:5432/postgres'],
    ['remoto escondido antes do último @', 'postgresql://postgres:senha@db.abcdefghij.supabase.co:5432,x@127.0.0.1/postgres'],
    ['lista de hosts no usuário', 'postgresql://u@db.abcdefghij.supabase.co,127.0.0.1@127.0.0.1:54322/postgres'],
    ['host vazio (cairia no PGHOST)', 'postgresql:///postgres'],
    ['host trocado por parâmetro', 'postgresql://postgres:postgres@127.0.0.1:54322/postgres?host=db.abcdefghij.supabase.co'],
    ['hostaddr trocado por parâmetro', 'postgresql://postgres:postgres@127.0.0.1:54322/postgres?hostaddr=10.0.0.5'],
    ['serviço do pg_service.conf', 'postgresql://127.0.0.1/postgres?service=producao'],
    ['protocolo que não é Postgres', 'https://abcdefghij.supabase.co'],
    ['texto que não é URL', 'producao'],
  ])('recusa %s', (_caso, url) => {
    expect(validarUrlLocal(url).ok).toBe(false);
  });

  it('recusa o nome de banco que o libpq leria como URI', () => {
    const resultado = validarUrlLocal(
      'postgresql://postgres:postgres@127.0.0.1:54322/postgresql%3A%2F%2Foutro-host%2Fpostgres',
    );
    expect(resultado.ok).toBe(false);
    expect(resultado.erro).toMatch(/letras, números e _/);
  });

  it('semear recusa a URL remota sem executar nada', () => {
    const chamadas: string[] = [];
    const executar = (programa: string) => {
      chamadas.push(programa);
      return { status: 0 };
    };
    expect(semear('postgresql://postgres:senha@db.abcdefghij.supabase.co:5432/postgres', raiz, executar)).toEqual({
      ok: false,
      erro: expect.stringMatching(/^recusado: .*não é um banco local/),
    });
    expect(chamadas).toEqual([]);
  });

  it('o psql recebe host, porta, usuário e banco já validados, a senha só no ambiente e nenhuma PG* herdada', () => {
    const anterior = process.env.PGHOSTADDR;
    process.env.PGHOSTADDR = '10.0.0.5';
    const chamadas: { programa: string; argumentos: string[]; env?: Record<string, string | undefined> }[] = [];
    const resultado = semear(URL_LOCAL_PADRAO, raiz, (programa, argumentos, opcoes) => {
      chamadas.push({ programa, argumentos, env: opcoes.env });
      return { status: 0 };
    });
    if (anterior === undefined) delete process.env.PGHOSTADDR;
    else process.env.PGHOSTADDR = anterior;
    expect(resultado).toEqual({ ok: true, destino: '127.0.0.1:54322/postgres' });
    const psql = chamadas[1];
    expect(psql.programa).toBe('psql');
    expect(psql.argumentos.slice(0, 8)).toEqual(['-h', '127.0.0.1', '-p', '54322', '-U', 'postgres', '-d', 'postgres']);
    expect(psql.argumentos.join(' ')).not.toContain('postgresql://');
    expect(psql.env?.PGPASSWORD).toBe('postgres');
    expect(psql.env?.PGHOSTADDR).toBeUndefined();
  });

  it('sem psql na máquina, usa o psql da imagem postgres:17 com os mesmos argumentos', () => {
    const chamadas: { programa: string; argumentos: string[] }[] = [];
    semear(URL_LOCAL_PADRAO, raiz, (programa, argumentos) => {
      chamadas.push({ programa, argumentos });
      return { status: programa === 'psql' ? 1 : 0 };
    });
    expect(chamadas[1].programa).toBe('docker');
    expect(chamadas[1].argumentos.slice(0, 10)).toEqual([
      'run', '--rm', '-i', '--network', 'host', '-e', 'PGPASSWORD', 'postgres:17', 'psql', '-h',
    ]);
  });

  it('o CLI sai com erro e não imprime a senha da URL', () => {
    const r = rodar({ BANCO_URL: 'postgresql://postgres:segredo-da-nuvem@db.abcdefghij.supabase.co:5432/postgres' });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/recusado: "db\.abcdefghij\.supabase\.co" não é um banco local/);
    expect(r.stdout + r.stderr).not.toContain('segredo-da-nuvem');
  });
});

describe('ENG-108 · usuários do seed para os testes e o e2e (D-058, D-715)', () => {
  it('um usuário de cada perfil da fazenda, os consultores A e B, o gestor e a diretoria técnica (D-050)', () => {
    expect(USUARIOS_DO_SEED.map((u) => u.perfil)).toEqual([
      'admin',
      'gerente',
      'gerente',
      'capataz',
      'vaqueiro',
      'suplementador',
      'leitura',
      'consultor_responsavel',
      'consultor_responsavel',
      'gestor_regiao',
      'diretoria_tecnica',
    ]);
  });

  it('cada e-mail exportado existe no seed, no domínio reservado .test', () => {
    USUARIOS_DO_SEED.forEach(({ email }) => {
      expect(email).toMatch(/@[a-z0-9-]+\.test$/);
      expect(sql).toContain(`'${email}'`);
    });
  });

  it('a senha local exportada é a mesma que o seed grava', () => {
    expect(sql).toContain(`crypt('${SENHA_LOCAL_DO_SEED}', gen_salt('bf'))`);
  });
});

describe('ENG-108 · conferência de login dos usuários do seed no Auth local (e2e)', () => {
  it('entra com cada usuário e a senha local, só no Auth local', async () => {
    const chamadas: { url: string; corpo: unknown; chave: unknown }[] = [];
    const resultado = await conferirLogin('http://127.0.0.1:54321', 'chave-anon-local', async (url, init) => {
      chamadas.push({ url, corpo: JSON.parse(String(init.body)), chave: new Headers(init.headers).get('apikey') });
      return { ok: true, status: 200 };
    });
    expect(resultado).toEqual({ ok: true, destino: 'http://127.0.0.1:54321' });
    expect(chamadas).toHaveLength(USUARIOS_DO_SEED.length);
    expect(chamadas[0]).toEqual({
      url: 'http://127.0.0.1:54321/auth/v1/token?grant_type=password',
      corpo: { email: 'admin@serradourada.test', password: SENHA_LOCAL_DO_SEED },
      chave: 'chave-anon-local',
    });
  });

  it('diz quem o Auth recusou', async () => {
    const resultado = await conferirLogin('http://localhost:54321', 'chave', async (_url, init) =>
      String(init.body).includes('vaqueiro') ? { ok: false, status: 400 } : { ok: true, status: 200 },
    );
    expect(resultado).toEqual({ ok: false, erro: 'o Auth local recusou: vaqueiro@serradourada.test (400).' });
  });

  it('recusa o Auth da nuvem sem chamar nada', async () => {
    let chamou = false;
    const resultado = await conferirLogin('https://abcdefghij.supabase.co', 'chave', async () => {
      chamou = true;
      return { ok: true, status: 200 };
    });
    expect(resultado.ok).toBe(false);
    expect(chamou).toBe(false);
  });
});
