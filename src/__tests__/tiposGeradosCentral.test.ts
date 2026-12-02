import { describe, it, expect, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { ESLint } from 'eslint';
import * as prettier from 'prettier';
import { arquivosVerificados } from '../../scripts/verificar-comentarios.mjs';

const raiz = resolve(__dirname, '../..');
const ARQUIVO_GERADO = 'packages/contratos/src/banco.gerado.ts';
const ler = (caminho: string) => readFileSync(join(raiz, caminho), 'utf8');

const tempoDeProcesso = { timeout: 30_000 };

const pastasTemporarias: string[] = [];

afterEach(() => {
  pastasTemporarias.splice(0).forEach((pasta) => rmSync(pasta, { recursive: true, force: true }));
});

const executavel = (pasta: string, nome: string, corpo: string) => {
  const caminho = join(pasta, nome);
  writeFileSync(caminho, `#!/usr/bin/env bash\n${corpo}\n`);
  chmodSync(caminho, 0o755);
};

const montarRaizFalsa = ({ schemaCentral, tiposDoBanco }: { schemaCentral: 't' | 'f'; tiposDoBanco: string }) => {
  const pasta = mkdtempSync(join(tmpdir(), 'banco-tipos-'));
  pastasTemporarias.push(pasta);
  ['scripts', 'supabase', 'packages/contratos/src', 'bin'].forEach((sub) => mkdirSync(join(pasta, sub), { recursive: true }));
  copyFileSync(join(raiz, 'scripts/banco.sh'), join(pasta, 'scripts/banco.sh'));
  copyFileSync(join(raiz, 'supabase/config.toml'), join(pasta, 'supabase/config.toml'));
  writeFileSync(join(pasta, 'tipos-do-banco.ts'), tiposDoBanco);
  executavel(join(pasta, 'bin'), 'docker', `echo ${schemaCentral}`);
  executavel(
    join(pasta, 'bin'),
    'pnpm',
    [
      'case "$*" in',
      `  *"gen types typescript --local --schema central"*) cat "${join(pasta, 'tipos-do-banco.ts')}" ;;`,
      '  *"exec prettier --stdin-filepath"*) cat ;;',
      '  *) echo "chamada inesperada: $*" >&2; exit 9 ;;',
      'esac',
    ].join('\n'),
  );
  return pasta;
};

const rodar = (pasta: string, comando: string) =>
  spawnSync('bash', [join(pasta, 'scripts/banco.sh'), comando], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${join(pasta, 'bin')}:${process.env.PATH ?? ''}` },
  });

const TIPOS = 'export type Database = { central: { Tables: { lote: { Row: { id: string } } } } };\n';

describe('D-731 · ENG-038 · pnpm banco:tipos gera banco.gerado.ts do banco local', () => {
  it('tem os scripts pnpm banco:tipos e banco:tipos:conferir', () => {
    const scripts: Record<string, string> = JSON.parse(ler('package.json')).scripts;
    expect(scripts['banco:tipos']).toBe('bash scripts/banco.sh tipos');
    expect(scripts['banco:tipos:conferir']).toBe('bash scripts/banco.sh conferir-tipos');
  });

  it('gera só o schema central, com a CLI de versão fixa, formatado pelo Prettier do repositório', () => {
    const script = ler('scripts/banco.sh');
    expect(script).toContain('gen types typescript --local --schema central');
    expect(script).toContain('pnpm exec prettier --stdin-filepath');
    expect(script).toMatch(/^TIPOS_GERADOS=packages\/contratos\/src\/banco\.gerado\.ts$/m);
  });

  it('escreve o arquivo com o que o banco local devolve', tempoDeProcesso, () => {
    const pasta = montarRaizFalsa({ schemaCentral: 't', tiposDoBanco: TIPOS });
    const resultado = rodar(pasta, 'tipos');
    expect(resultado.status).toBe(0);
    expect(readFileSync(join(pasta, ARQUIVO_GERADO), 'utf8')).toBe(TIPOS);
  });

  it('recusa gerar de um banco sem o schema central e diz como montar', tempoDeProcesso, () => {
    const pasta = montarRaizFalsa({ schemaCentral: 'f', tiposDoBanco: TIPOS });
    const resultado = rodar(pasta, 'tipos');
    expect(resultado.status).toBe(1);
    expect(resultado.stderr).toContain('pnpm banco:subir && pnpm banco:testar');
    expect(existsSync(join(pasta, ARQUIVO_GERADO))).toBe(false);
  });

  it('o arquivo commitado descreve o schema central', () => {
    const gerado = ler(ARQUIVO_GERADO);
    expect(gerado).toContain('export type Database = {');
    expect(gerado).toMatch(/^ {2}central: \{$/m);
    expect(gerado).not.toMatch(/^ {2}public: \{$/m);
  });
});

describe('ENG-076 · o CI regenera os tipos e falha se divergirem das migrations', () => {
  it('passa quando o arquivo commitado bate com o banco', tempoDeProcesso, () => {
    const pasta = montarRaizFalsa({ schemaCentral: 't', tiposDoBanco: TIPOS });
    writeFileSync(join(pasta, ARQUIVO_GERADO), TIPOS);
    expect(rodar(pasta, 'conferir-tipos').status).toBe(0);
  });

  it('falha com a diferença e a instrução de rodar pnpm banco:tipos quando divergem', tempoDeProcesso, () => {
    const pasta = montarRaizFalsa({ schemaCentral: 't', tiposDoBanco: TIPOS.replace('id: string', 'id: number') });
    writeFileSync(join(pasta, ARQUIVO_GERADO), TIPOS);
    const resultado = rodar(pasta, 'conferir-tipos');
    expect(resultado.status).toBe(1);
    expect(resultado.stdout).toContain('+export type Database = { central: { Tables: { lote: { Row: { id: number } } } } };');
    expect(resultado.stdout).toContain('Rode pnpm banco:tipos');
  });

  it('falha quando o arquivo ainda não foi gerado', tempoDeProcesso, () => {
    const pasta = montarRaizFalsa({ schemaCentral: 't', tiposDoBanco: TIPOS });
    const resultado = rodar(pasta, 'conferir-tipos');
    expect(resultado.status).toBe(1);
    expect(resultado.stdout).toContain('Rode pnpm banco:tipos');
  });

  it('o job banco instala as dependências e confere os tipos depois de aplicar as migrations e antes de derrubar', () => {
    const job = ler('.github/workflows/ci.yml').split(/^ {2}banco:$/m)[1] ?? '';
    const posicao = (trecho: string) => job.indexOf(trecho);
    expect(posicao('pnpm install --frozen-lockfile')).toBeGreaterThan(-1);
    expect(posicao('pnpm install --frozen-lockfile')).toBeLessThan(posicao('pnpm banco:subir'));
    expect(posicao('pnpm banco:testar')).toBeLessThan(posicao('pnpm banco:tipos:conferir'));
    expect(posicao('pnpm banco:tipos:conferir')).toBeLessThan(job.lastIndexOf('pnpm banco:derrubar'));
    expect(job).not.toMatch(/run: pnpm banco:tipos:conferir\n\s+continue-on-error/);
  });
});

describe('ENG-124 · o arquivo gerado fica fora da verificação de comentários e do lint, por configuração', () => {
  it('o verificador de comentários (ENG-199) não lê o arquivo gerado, mas lê o resto do pacote', () => {
    const verificados = arquivosVerificados(raiz);
    expect(verificados).not.toContain(ARQUIVO_GERADO);
    expect(verificados).toContain('packages/contratos/src/index.ts');
  });

  it('o ESLint ignora o arquivo gerado, mas não o resto do pacote', tempoDeProcesso, async () => {
    const eslint = new ESLint({ cwd: raiz });
    expect(await eslint.isPathIgnored(join(raiz, ARQUIVO_GERADO))).toBe(true);
    expect(await eslint.isPathIgnored(join(raiz, 'packages/contratos/src/index.ts'))).toBe(false);
  });

  it('o arquivo gerado segue no formato do Prettier, que o formatar:conferir confere', async () => {
    const caminho = join(raiz, ARQUIVO_GERADO);
    const opcoes = { ...(await prettier.resolveConfig(caminho)), filepath: caminho };
    expect(await prettier.check(ler(ARQUIVO_GERADO), opcoes)).toBe(true);
  });
});
