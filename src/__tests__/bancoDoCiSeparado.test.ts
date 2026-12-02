import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { URL_LOCAL_PADRAO, urlDoBancoLocal } from '../../scripts/semear-banco.mjs';

const RAIZ = resolve(__dirname, '../..');
const ci = readFileSync(resolve(RAIZ, '.github/workflows/ci.yml'), 'utf8');

function bancoSh(argumentos: string[], ambiente: Record<string, string> = {}) {
  return spawnSync('bash', [resolve(RAIZ, 'scripts/banco.sh'), ...argumentos], {
    cwd: RAIZ,
    env: { PATH: process.env.PATH ?? '', ...ambiente },
    encoding: 'utf8',
  });
}

function portasExportadas(ambiente: Record<string, string> = {}) {
  return Object.fromEntries(
    bancoSh(['portas'], ambiente)
      .stdout.trim()
      .split('\n')
      .map((linha) => linha.split('=') as [string, string]),
  );
}

function job(nome: string): string {
  return ci.split(new RegExp(`^ {2}${nome}:$`, 'm'))[1]?.split(/^ {2}[a-z-]+:$/m)[0] ?? '';
}

describe('o CI usa um Supabase local próprio, separado do dos agentes na mesma VPS', () => {
  it('sem variáveis, mantém o projeto e as portas do config.toml', () => {
    expect(portasExportadas()).toMatchObject({
      SUPABASE_PROJECT_ID: 'sal-projeto-v1',
      SUPABASE_API_PORT: '54321',
      SUPABASE_DB_PORT: '54322',
      SUPABASE_DB_SHADOW_PORT: '54320',
      SUPABASE_STUDIO_PORT: '54323',
      SUPABASE_INBUCKET_PORT: '54324',
      SUPABASE_ANALYTICS_PORT: '54327',
      SUPABASE_DB_POOLER_PORT: '54329',
      SUPABASE_EDGE_RUNTIME_INSPECTOR_PORT: '8083',
    });
    expect(bancoSh(['url']).stdout.trim()).toBe(URL_LOCAL_PADRAO);
  });

  it('com CENTRAL_BANCO_PROJETO e CENTRAL_BANCO_DESLOCAMENTO, troca o projeto e desloca todas as portas', () => {
    const ambiente = { CENTRAL_BANCO_PROJETO: 'sal-ci', CENTRAL_BANCO_DESLOCAMENTO: '1000' };
    expect(portasExportadas(ambiente)).toMatchObject({
      SUPABASE_PROJECT_ID: 'sal-ci',
      SUPABASE_API_PORT: '55321',
      SUPABASE_DB_PORT: '55322',
      SUPABASE_DB_SHADOW_PORT: '55320',
      SUPABASE_STUDIO_PORT: '55323',
      SUPABASE_INBUCKET_PORT: '55324',
      SUPABASE_ANALYTICS_PORT: '55327',
      SUPABASE_DB_POOLER_PORT: '55329',
      SUPABASE_EDGE_RUNTIME_INSPECTOR_PORT: '9083',
    });
    expect(bancoSh(['url'], ambiente).stdout.trim()).toBe('postgresql://postgres:postgres@127.0.0.1:55322/postgres');
  });

  it.each([
    ['projeto com caractere de shell', { CENTRAL_BANCO_PROJETO: 'a;b' }],
    ['projeto com maiúscula', { CENTRAL_BANCO_PROJETO: 'SalCi' }],
    ['deslocamento que não é número', { CENTRAL_BANCO_DESLOCAMENTO: 'mil' }],
    ['deslocamento negativo', { CENTRAL_BANCO_DESLOCAMENTO: '-1' }],
  ])('recusa %s', (_caso, ambiente) => {
    const resultado = bancoSh(['url'], ambiente);
    expect(resultado.status).toBe(2);
    expect(resultado.stderr).toMatch(/ERRO: CENTRAL_BANCO_/);
  });

  it('os scripts de seed, importação e conferência seguem o deslocamento do banco', () => {
    expect(urlDoBancoLocal({})).toBe(URL_LOCAL_PADRAO);
    expect(urlDoBancoLocal({ CENTRAL_BANCO_DESLOCAMENTO: '1000' })).toBe(
      'postgresql://postgres:postgres@127.0.0.1:55322/postgres',
    );
    for (const script of ['semear-banco', 'semear-app-atual', 'importar-app-atual', 'conferir-importacao', 'definir-equipe']) {
      expect(readFileSync(resolve(RAIZ, `scripts/${script}.mjs`), 'utf8')).toContain(
        'process.env.BANCO_URL || urlDoBancoLocal(process.env)',
      );
    }
    expect(readFileSync(resolve(RAIZ, 'scripts/testar-importacao-app-atual.sh'), 'utf8')).toContain(
      'BANCO_URL="${BANCO_URL:-$(bash "$RAIZ/scripts/banco.sh" url)}"',
    );
  });

  it.each(['banco', 'central-acesso'])('o job %s usa o banco próprio do CI e sempre o derruba no fim', (nome) => {
    const texto = job(nome);
    expect(texto).toMatch(/CENTRAL_BANCO_PROJETO: \S+/);
    expect(texto).toMatch(/CENTRAL_BANCO_DESLOCAMENTO: '\d+'/);
    expect(texto).toMatch(/- name: Derrubar o Supabase local\n\s+if: always\(\)\n\s+run: pnpm banco:derrubar/);
  });
});
