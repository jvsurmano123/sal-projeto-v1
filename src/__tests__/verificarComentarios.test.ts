import { describe, it, expect, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { arquivosVerificados, verificarRaiz, verificarTexto } from '../../scripts/verificar-comentarios.mjs';

const raiz = resolve(__dirname, '../..');
const script = resolve(raiz, 'scripts/verificar-comentarios.mjs');

const linhas = (caminho: string, texto: string) => verificarTexto(caminho, texto).map((p) => p.linha);
const motivos = (caminho: string, texto: string) => verificarTexto(caminho, texto).map((p) => p.motivo);

const pastasTemporarias: string[] = [];

const criarRaiz = (arquivos: Record<string, string>) => {
  const pasta = mkdtempSync(join(tmpdir(), 'verificar-comentarios-'));
  pastasTemporarias.push(pasta);
  Object.entries(arquivos).forEach(([caminho, texto]) => {
    mkdirSync(dirname(join(pasta, caminho)), { recursive: true });
    writeFileSync(join(pasta, caminho), texto);
  });
  return pasta;
};

const tempoDoCli = { timeout: 30_000 };

const rodar = (pasta: string) => spawnSync(process.execPath, [script, pasta], { cwd: raiz, encoding: 'utf8' });

afterEach(() => {
  pastasTemporarias.splice(0).forEach((pasta) => rmSync(pasta, { recursive: true, force: true }));
});

describe('ENG-199 · D-900 · TS/TSX/JS: comentários achados pelo compilador typescript', () => {
  it('acusa comentário de linha, de bloco, no fim do arquivo e entre parâmetros, com a linha certa', () => {
    expect(linhas('a.ts', 'const a = 1;\n// linha\nconst b = 2;')).toEqual([2]);
    expect(linhas('a.ts', 'const a = 1; // no fim da linha')).toEqual([1]);
    expect(linhas('a.ts', 'const a = 1;\n\n/* fim */')).toEqual([3]);
    expect(linhas('a.ts', 'function f(/* p */ a: number) {\n  return a /* t */;\n}')).toEqual([1, 2]);
    expect(linhas('a.js', '/** doc */\nexport const a = 1;')).toEqual([1]);
    expect(linhas('a.mjs', '// a\n// b\nexport const a = 1;')).toEqual([1, 2]);
  });

  it('não confunde // e /* dentro de texto, template, URL ou expressão regular', () => {
    expect(verificarTexto('a.ts', 'const u = "https://exemplo.com/x";')).toEqual([]);
    expect(verificarTexto('a.ts', "const s = '/* não é comentário */';")).toEqual([]);
    expect(verificarTexto('a.ts', 'const t = `a // b ${1} /* c */ d`;')).toEqual([]);
    expect(verificarTexto('a.ts', 'const r = /\\/\\/x/g;')).toEqual([]);
  });

  it('acusa {/* */} no JSX e comentário entre atributos, mas não o texto // do JSX', () => {
    expect(linhas('a.tsx', 'export const A = () => <div>{/* oi */}</div>;')).toEqual([1]);
    expect(linhas('a.tsx', 'export const A = () => (\n  <div\n    // atributo\n    id="x"\n  />\n);')).toEqual([3]);
    expect(verificarTexto('a.tsx', 'export const A = () => <p>// texto /* visível */</p>;')).toEqual([]);
    expect(verificarTexto('a.jsx', 'export const A = () => <a href="https://x.com">link</a>;')).toEqual([]);
  });
});

describe('ENG-199 · SQL: -- e /* fora de texto', () => {
  it('acusa -- e /* no SQL, com a linha', () => {
    expect(linhas('m.sql', 'select 1; -- fim\n/* bloco */\nselect 2;')).toEqual([1, 2]);
    expect(linhas('m.sql', 'create table t (\n  a int /* x */\n);')).toEqual([2]);
  });

  it("ignora -- e /* dentro de '…', \"…\" e $$…$$", () => {
    expect(verificarTexto('m.sql', "select '-- não', 'a''b /* não */';")).toEqual([]);
    expect(verificarTexto('m.sql', 'select 1 as "col--x", 2 as "/*y*/";')).toEqual([]);
    expect(verificarTexto('m.sql', 'create function f() returns int as $$ select 1; -- dentro $$ language sql;')).toEqual([]);
    expect(verificarTexto('m.sql', 'do $corpo$ begin perform 1; /* dentro */ end $corpo$;')).toEqual([]);
    expect(verificarTexto('m.sql', "select E'it\\'s -- dentro';")).toEqual([]);
  });

  it('acusa o comentário que vem depois de um texto fechado', () => {
    expect(linhas('m.sql', "select 'a';\n-- depois\n")).toEqual([2]);
    expect(linhas('m.sql', 'select $$a$$; -- depois')).toEqual([1]);
  });
});

describe('ENG-199 · CSS: /* fora de texto', () => {
  it('acusa /* */ no CSS e ignora dentro de texto', () => {
    expect(linhas('e.css', '.a {\n  color: red; /* x */\n}')).toEqual([2]);
    expect(verificarTexto('e.css', '.a::before { content: "/* não */"; background: url(https://x.com/a.png); }')).toEqual([]);
  });
});

describe('ENG-199 · JSON precisa passar em JSON.parse', () => {
  it('aceita JSON puro e recusa JSON com comentário, apontando a linha', () => {
    expect(verificarTexto('tsconfig.json', '{\n  "compilerOptions": { "strict": true }\n}')).toEqual([]);
    expect(linhas('tsconfig.json', '{\n  "strict": true,\n  // x\n  "a": 1\n}')).toEqual([3]);
    expect(motivos('p.json', '{ /* x */ }')[0]).toContain('JSON.parse');
  });
});

describe('ENG-123 · diretivas que calam verificação são acusadas pelo nome', () => {
  it.each([
    ['a.ts', '// eslint-disable-next-line\nconst a = 1;', 'eslint-disable'],
    ['a.ts', '/* eslint-disable */\nconst a = 1;', 'eslint-disable'],
    ['a.ts', '// @ts-ignore\nconst a = 1;', '@ts-ignore'],
    ['a.ts', '// @ts-expect-error\nconst a = 1;', '@ts-expect-error'],
    ['a.ts', '// @ts-nocheck\nconst a = 1;', '@ts-nocheck'],
    ['f.ts', '// deno-lint-ignore no-explicit-any\nconst a = 1;', 'deno-lint-ignore'],
    ['a.ts', 'await import(/* @vite-ignore */ caminho);', '@vite-ignore'],
    ['a.ts', '// TODO: depois\nconst a = 1;', 'TODO'],
    ['a.ts', '// FIXME\nconst a = 1;', 'FIXME'],
    ['m.sql', '-- TODO revisar\nselect 1;', 'TODO'],
    ['e.css', '/* FIXME */ .a {}', 'FIXME'],
  ])('%s com %j acusa %s', (caminho, texto, diretiva) => {
    expect(motivos(caminho, texto)).toEqual([`diretiva proibida "${diretiva}" em comentário`]);
  });
});

describe('ENG-199 · única exceção: /// <reference types="…" /> em *.d.ts', () => {
  it('aceita a referência de tipos só em arquivo .d.ts', () => {
    expect(verificarTexto('env.d.ts', '/// <reference types="vite/client" />\nexport {};')).toEqual([]);
    expect(linhas('env.ts', '/// <reference types="vite/client" />\nexport {};')).toEqual([1]);
  });

  it('não estende a exceção a outro comentário de barra tripla nem a outra referência', () => {
    expect(linhas('env.d.ts', '/// comentário\nexport {};')).toEqual([1]);
    expect(linhas('env.d.ts', '/// <reference path="./x.d.ts" />\nexport {};')).toEqual([1]);
  });
});

describe('ENG-199 · caminhos verificados e saída com arquivo e linha', () => {
  it('verifica packages/, apps/central/, supabase/functions/, supabase/seed/ e só as migrations *_central_*.sql', () => {
    const pasta = criarRaiz({
      'packages/dominio/src/a.ts': 'export const a = 1;\n',
      'packages/dominio/node_modules/x/b.ts': '// fora\n',
      'packages/dominio/README.md': '# leia\n',
      'apps/central/src/b.tsx': 'export const B = () => <p />;\n',
      'apps/central/estilo.css': '.a {}\n',
      'supabase/functions/f/index.ts': 'export {};\n',
      'supabase/seed/fazenda.sql': 'select 1;\n',
      'supabase/migrations/20261210120000_central_cria_livro.sql': 'select 1;\n',
      'supabase/migrations/0048_convite.sql': '-- app atual\n',
      'src/app.ts': '// app atual\n',
    });
    expect(arquivosVerificados(pasta)).toEqual([
      'apps/central/estilo.css',
      'apps/central/src/b.tsx',
      'packages/dominio/src/a.ts',
      'supabase/functions/f/index.ts',
      'supabase/migrations/20261210120000_central_cria_livro.sql',
      'supabase/seed/fazenda.sql',
    ]);
  });

  it('o CLI falha e diz arquivo:linha de cada problema', tempoDoCli, () => {
    const pasta = criarRaiz({
      'packages/ui/src/a.ts': 'export const a = 1;\n// x\n',
      'supabase/migrations/20261210120000_central_x.sql': 'select 1;\n\n-- y\n',
      'apps/central/package.json': '{\n  "name": "central", // z\n}\n',
    });
    const r = rodar(pasta);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('packages/ui/src/a.ts:2: comentário');
    expect(r.stderr).toContain('supabase/migrations/20261210120000_central_x.sql:3: comentário');
    expect(r.stderr).toContain('apps/central/package.json:2:');
    expect(verificarRaiz(pasta)).toHaveLength(3);
  });

  it('o CLI passa quando não há comentário', tempoDoCli, () => {
    const pasta = criarRaiz({ 'packages/ui/src/a.ts': 'export const a = "https://x.com";\n' });
    const r = rodar(pasta);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('ok: 1 arquivo(s)');
  });

  it('o código novo do repositório passa', { timeout: 60_000 }, () => {
    expect(verificarRaiz(raiz)).toEqual([]);
  });

  it('o próprio script e a sua declaração de tipos não têm comentários', () => {
    expect(verificarTexto('verificar-comentarios.mjs', readFileSync(script, 'utf8'))).toEqual([]);
    const tipos = resolve(raiz, 'scripts/verificar-comentarios.d.mts');
    expect(verificarTexto('verificar-comentarios.d.mts', readFileSync(tipos, 'utf8'))).toEqual([]);
  });
});
