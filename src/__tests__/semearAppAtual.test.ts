import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { URL_LOCAL_PADRAO } from '../../scripts/semear-banco.mjs';
import {
  ARQUIVO_DO_SEED_APP_ATUAL,
  SENHA_LOCAL_DO_SEED_APP_ATUAL,
  USUARIOS_DO_SEED_APP_ATUAL,
  semearAppAtual,
} from '../../scripts/semear-app-atual.mjs';

const raiz = resolve(__dirname, '../..');
const script = resolve(raiz, 'scripts/semear-app-atual.mjs');
const sql = readFileSync(resolve(raiz, ARQUIVO_DO_SEED_APP_ATUAL), 'utf8');

function rodar(env: Record<string, string>) {
  return spawnSync(process.execPath, [script], {
    cwd: raiz,
    env: { PATH: '', ...env },
    encoding: 'utf8',
  });
}

describe('ENG-082 · pnpm banco:semear-app-atual só roda no banco local (#313)', () => {
  it('o comando existe e aponta para o script', () => {
    const pkg = JSON.parse(readFileSync(resolve(raiz, 'package.json'), 'utf8'));
    expect(pkg.scripts['banco:semear-app-atual']).toBe('node scripts/semear-app-atual.mjs');
  });

  it.each([
    ['projeto na nuvem', 'postgresql://postgres:senha@db.abcdefghij.supabase.co:5432/postgres'],
    ['pooler da nuvem', 'postgresql://postgres.abcdefghij:senha@aws-0-sa-east-1.pooler.supabase.com:6543/postgres'],
    ['host trocado por parâmetro', 'postgresql://postgres:postgres@127.0.0.1:54322/postgres?host=db.abcdefghij.supabase.co'],
  ])('recusa %s sem executar nada', (_caso, url) => {
    const chamadas: string[] = [];
    const resultado = semearAppAtual(url, raiz, (programa) => {
      chamadas.push(programa);
      return { status: 0 };
    });
    expect(resultado.ok).toBe(false);
    expect(resultado.erro).toMatch(/^recusado: /);
    expect(chamadas).toEqual([]);
  });

  it('no banco local, o psql recebe o seed do app atual numa transação única', () => {
    const chamadas: { programa: string; argumentos: string[]; input?: string }[] = [];
    const resultado = semearAppAtual(URL_LOCAL_PADRAO, raiz, (programa, argumentos, opcoes) => {
      chamadas.push({ programa, argumentos, input: opcoes.input });
      return { status: 0 };
    });
    expect(resultado).toEqual({ ok: true, destino: '127.0.0.1:54322/postgres' });
    const psql = chamadas[1];
    expect(psql.argumentos).toEqual(expect.arrayContaining(['-1', 'ON_ERROR_STOP=1']));
    expect(psql.input).toBe(sql);
  });

  it('o CLI sai com erro e não imprime a senha da URL', () => {
    const r = rodar({ BANCO_URL: 'postgresql://postgres:segredo-da-nuvem@db.abcdefghij.supabase.co:5432/postgres' });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/recusado: "db\.abcdefghij\.supabase\.co" não é um banco local/);
    expect(r.stdout + r.stderr).not.toContain('segredo-da-nuvem');
  });
});

describe('ENG-176 · o seed do app atual é sintético (#313)', () => {
  it('dois consultores controller, usuários de fazenda sem papel Máxima e um perfil sem fazenda', () => {
    expect(USUARIOS_DO_SEED_APP_ATUAL.filter((u) => u.papel === 'controller').map((u) => u.fazenda)).toEqual([
      'Fazenda Exemplo',
      'Sítio Boa Vista',
    ]);
    expect(USUARIOS_DO_SEED_APP_ATUAL.filter((u) => u.papel !== 'controller' && u.fazenda !== null)).not.toHaveLength(0);
    expect(USUARIOS_DO_SEED_APP_ATUAL.filter((u) => u.fazenda === null)).toHaveLength(1);
  });

  it('cada e-mail exportado existe no seed, no domínio reservado .test', () => {
    USUARIOS_DO_SEED_APP_ATUAL.forEach(({ email, papel }) => {
      expect(email).toMatch(/@[a-z0-9-]+\.test$/);
      expect(sql).toContain(`'${email}', '${papel}'`);
    });
  });

  it('a senha local exportada é a mesma que o seed grava', () => {
    expect(sql).toContain(`crypt('${SENHA_LOCAL_DO_SEED_APP_ATUAL}', gen_salt('bf'))`);
  });

  it('os ids do seed têm prefixo próprio e o seed só apaga o que é dele', () => {
    expect(sql).toContain("'a7a1' || lpad(to_hex(p_tabela), 4, '0')");
    const apagamentos = sql.match(/^(DELETE|TRUNCATE).*$/gm) ?? [];
    expect(apagamentos).toEqual([
      "DELETE FROM public.farms WHERE id::text LIKE 'a7a1%';",
      "DELETE FROM auth.users WHERE id::text LIKE 'a7a1%';",
    ]);
  });

  it('o seed não abre nem fecha transação: quem chama decide (psql -1 ou o teste com ROLLBACK)', () => {
    expect(sql).not.toMatch(/^\s*(BEGIN|COMMIT|ROLLBACK)\s*;/im);
  });

  it('nenhum CPF, CNPJ ou telefone no seed', () => {
    expect(sql).not.toMatch(/\b\d{11}\b|\b\d{14}\b|\(\d{2}\)\s?\d{4,5}-?\d{4}/);
  });
});
