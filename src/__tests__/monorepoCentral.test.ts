import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import ts from 'typescript';

type PacoteJson = {
  name?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
};

const raiz = resolve(__dirname, '../..');

const pastasDaCentral = [
  { pasta: 'apps/central', nome: '@central/app' },
  { pasta: 'packages/dominio', nome: '@central/dominio' },
  { pasta: 'packages/aplicacao', nome: '@central/aplicacao' },
  { pasta: 'packages/contratos', nome: '@central/contratos' },
  { pasta: 'packages/ui', nome: '@central/ui' },
] as const;

const lerTexto = (caminho: string) => readFileSync(join(raiz, caminho), 'utf8');
const lerPacote = (pasta: string) => JSON.parse(lerTexto(join(pasta, 'package.json'))) as PacoteJson;

const listarArquivos = (pasta: string): string[] =>
  readdirSync(pasta).flatMap((nome) => {
    if (['node_modules', 'dist', 'test-results'].includes(nome)) return [];
    const caminho = join(pasta, nome);
    return statSync(caminho).isDirectory() ? listarArquivos(caminho) : [caminho];
  });

const arquivosDaCentral = pastasDaCentral.flatMap(({ pasta }) =>
  listarArquivos(join(raiz, pasta)).map((caminho) => relative(raiz, caminho)),
);

const temComentario = (texto: string) => {
  const leitor = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.JSX, texto);
  for (let token = leitor.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = leitor.scan()) {
    if (token === ts.SyntaxKind.SingleLineCommentTrivia || token === ts.SyntaxKind.MultiLineCommentTrivia) return true;
  }
  return false;
};

const ehJsonPuro = (texto: string) => {
  try {
    JSON.parse(texto);
    return true;
  } catch {
    return false;
  }
};

describe('D-700 · D-703 · monorepo pnpm com apps/central e pacotes @central/*', () => {
  it('o pnpm-workspace.yaml inclui apps/* e packages/*', () => {
    const linhas = lerTexto('pnpm-workspace.yaml').split('\n').map((linha) => linha.trim());
    expect(linhas).toContain('packages:');
    expect(linhas).toContain('- apps/*');
    expect(linhas).toContain('- packages/*');
  });

  it('o lockfile tem cada pasta da Central, para o pnpm install --frozen-lockfile instalar tudo da raiz', () => {
    const lockfile = lerTexto('pnpm-lock.yaml');
    for (const { pasta } of pastasDaCentral) expect(lockfile).toMatch(new RegExp(`^  ${pasta}:`, 'm'));
  });

  it.each(pastasDaCentral)('$pasta tem package.json com o nome $nome', ({ pasta, nome }) => {
    expect(lerPacote(pasta).name).toBe(nome);
  });

  it('packages/contratos expõe o tipo do banco gerado e o contrato da resposta das functions, sem regra', () => {
    const indice = lerTexto('packages/contratos/src/index.ts');
    expect(indice).toContain("export type { Database } from './banco.gerado.ts';");
    expect(indice).toContain("from './respostaDaFuncao.ts';");
  });

  it('apps/central entra pelo src/main.tsx, sem src/index.ts de pacote', () => {
    expect(existsSync(join(raiz, 'apps/central/src/main.tsx'))).toBe(true);
    expect(existsSync(join(raiz, 'apps/central/src/index.ts'))).toBe(false);
  });

  it.each(pastasDaCentral)('ENG-198 · $pasta tem README.md', ({ pasta }) => {
    expect(existsSync(join(raiz, pasta, 'README.md'))).toBe(true);
  });

  it('o app atual continua na raiz com o mesmo nome e os mesmos scripts de build e teste', () => {
    const pacoteDaRaiz = JSON.parse(lerTexto('package.json')) as PacoteJson & { scripts: Record<string, string> };
    expect(pacoteDaRaiz.name).toBe('sal-distribuic-a-o');
    expect(pacoteDaRaiz.scripts.build).toBe('node scripts/verificar-env.mjs && tsc -b && vite build');
    expect(pacoteDaRaiz.scripts['test:run']).toBe('vitest run');
  });
});

describe('ADR 0010 · ENG-011 · o domínio não tem dependências de produção', () => {
  it('packages/dominio/package.json não declara dependencies', () => {
    expect(Object.keys(lerPacote('packages/dominio').dependencies ?? {})).toEqual([]);
  });
});

describe('ADR 0010 · ENG-037 · marcar só é usado pelas construtoras do domínio', () => {
  const importaMarca = (arquivo: string) => /['"][^'"]*\/marca(\.ts)?['"]/.test(lerTexto(arquivo));
  const quemImportaMarca = arquivosDaCentral.filter((arquivo) => /\.tsx?$/.test(arquivo) && importaMarca(arquivo));

  it('existe ao menos uma construtora que usa marcar', () => {
    expect(quemImportaMarca.length).toBeGreaterThan(0);
  });

  it('só arquivos de regra de packages/dominio importam marca.ts, nunca o index.ts, testes ou fábricas de teste', () => {
    const foraDoLugar = quemImportaMarca.filter(
      (arquivo) =>
        !arquivo.startsWith('packages/dominio/src/') ||
        arquivo === 'packages/dominio/src/index.ts' ||
        arquivo.startsWith('packages/dominio/src/testes/') ||
        arquivo.endsWith('.test.ts'),
    );
    expect(foraDoLugar).toEqual([]);
  });

  it('o index.ts do domínio não reexporta marca.ts', () => {
    expect(lerTexto('packages/dominio/src/index.ts')).not.toMatch(/marca(\.ts)?'/);
  });
});

describe('ENG-206 · dependências da Central com versão exata', () => {
  it.each(pastasDaCentral)('$pasta não usa ^ nem ~ nas versões', ({ pasta }) => {
    const pacote = lerPacote(pasta);
    const versoes = [pacote.dependencies, pacote.devDependencies, pacote.peerDependencies, pacote.optionalDependencies]
      .flatMap((grupo) => Object.values(grupo ?? {}));
    expect(versoes.filter((versao) => /^[\^~]/.test(versao))).toEqual([]);
  });
});

describe('D-900 · ENG-199 · nenhum comentário nos arquivos da Central', () => {
  it('existem arquivos da Central para conferir', () => {
    expect(arquivosDaCentral.length).toBeGreaterThan(0);
  });

  it('todo JSON da Central é JSON puro', () => {
    const jsons = arquivosDaCentral.filter((arquivo) => arquivo.endsWith('.json'));
    expect(jsons.filter((arquivo) => !ehJsonPuro(lerTexto(arquivo)))).toEqual([]);
  });

  it('nenhum arquivo TS ou JS da Central tem comentário', () => {
    const codigos = arquivosDaCentral.filter((arquivo) => /\.(ts|tsx|js|mjs|cjs)$/.test(arquivo));
    expect(codigos.filter((arquivo) => temComentario(lerTexto(arquivo)))).toEqual([]);
  });

  it('o detector acusa comentário de linha e de bloco e ignora // dentro de texto', () => {
    expect(temComentario('const a = 1;\n// nota\n')).toBe(true);
    expect(temComentario('/* nota */ export {};')).toBe(true);
    expect(temComentario('const url = "https://exemplo.com";')).toBe(false);
  });
});
