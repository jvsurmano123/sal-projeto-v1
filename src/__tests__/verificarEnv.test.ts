import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';

const raiz = resolve(__dirname, '../..');
const script = resolve(raiz, 'scripts/verificar-env.mjs');

function rodar(env: Record<string, string>) {
  // Ambiente limpo: só PATH + as variáveis do caso (nada herdado do computador de quem roda).
  return spawnSync(process.execPath, [script], {
    cwd: raiz,
    env: { PATH: process.env.PATH ?? '', ...env },
    encoding: 'utf8',
  });
}

describe('barreira de build: scripts/verificar-env.mjs (#10)', () => {
  it('sem as variáveis: o build falha com instrução clara', () => {
    const r = rodar({});
    // Só vale se não houver .env* local sobrando que preencha as variáveis.
    if (existsSync(resolve(raiz, '.env')) || existsSync(resolve(raiz, '.env.local'))) return;
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/VITE_SUPABASE_URL/);
    expect(r.stderr).toMatch(/docs\/deploy-ambientes\.md/);
  });

  it('com as variáveis corretas: passa e mostra só o host', () => {
    const r = rodar({ VITE_SUPABASE_URL: 'https://abcdefghij.supabase.co', VITE_SUPABASE_ANON_KEY: 'chave-de-teste-123' });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('abcdefghij.supabase.co');
    expect(r.stdout + r.stderr).not.toContain('chave-de-teste-123');
  });

  it('URL errada ou chave de serviço: falha e nunca imprime a chave', () => {
    const chave = 'sb_secret_super_secreta_123';
    const r = rodar({ VITE_SUPABASE_URL: 'https://abcdefghij.supabase.co', VITE_SUPABASE_ANON_KEY: chave });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/serviço/);
    expect(r.stdout + r.stderr).not.toContain(chave);
    expect(rodar({ VITE_SUPABASE_URL: 'https://exemplo.com', VITE_SUPABASE_ANON_KEY: 'x' }).status).toBe(1);
  });
});

describe('repositório sem .env versionado', () => {
  it('.gitignore cobre .env* menos o modelo, e o build roda a verificação', () => {
    const gi = readFileSync(resolve(raiz, '.gitignore'), 'utf8').split('\n');
    expect(gi).toContain('.env');
    expect(gi).toContain('.env.*');
    expect(gi).toContain('!.env.example');
    const pkg = JSON.parse(readFileSync(resolve(raiz, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts.build).toMatch(/^node scripts\/verificar-env\.mjs && /);
  });
});
