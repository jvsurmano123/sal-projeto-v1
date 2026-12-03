import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ESLint } from 'eslint';
import * as prettier from 'prettier';

const raiz = resolve(__dirname, '../..');
const ARQUIVOS_DE_EXEMPLO = [
  'packages/*/src/*.ts',
  'packages/*/src/*/*.ts',
  'apps/central/*.ts',
  'apps/central/src/*.ts',
  'apps/central/src/*/!(ids).ts',
  'apps/central/src/*/*/*.ts',
  'supabase/functions/*.ts',
  'supabase/functions/*/*.ts',
];

const eslint = new ESLint({
  cwd: raiz,
  overrideConfig: {
    files: ['packages/**/*.ts', 'apps/central/**/*.ts', 'supabase/functions/**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ARQUIVOS_DE_EXEMPLO,
          defaultProject: 'tsconfig.base.json',
          maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING: 100,
        },
      },
    },
  },
});

const lerJson = (caminho: string) => JSON.parse(readFileSync(join(raiz, caminho), 'utf8'));

const acusar = async (caminho: string, codigo: string) => {
  const [resultado] = await eslint.lintText(codigo, { filePath: join(raiz, caminho) });
  return [...new Set(resultado.messages.map((mensagem) => mensagem.ruleId ?? mensagem.message))];
};

const funcaoComLinhas = (linhas: number) =>
  `export const somar = (a: number): number => {\n${Array.from({ length: linhas - 3 }, (_, i) => `  const v${i} = a;`).join('\n')}\n  return a + ${Array.from({ length: linhas - 3 }, (_, i) => `v${i}`).join(' + ')};\n};\n`;

const LIMITE = 120_000;

describe('ENG-035 · ENG-041 · tsconfig.base.json estrito dos pacotes novos', () => {
  const opcoes = lerJson('tsconfig.base.json').compilerOptions;

  it.each([
    'strict',
    'noUncheckedIndexedAccess',
    'exactOptionalPropertyTypes',
    'noImplicitOverride',
    'noImplicitReturns',
    'noFallthroughCasesInSwitch',
    'noUnusedLocals',
    'noUnusedParameters',
    'useUnknownInCatchVariables',
    'verbatimModuleSyntax',
    'erasableSyntaxOnly',
  ])('liga %s', (opcao) => {
    expect(opcoes[opcao]).toBe(true);
  });

  it.each(['packages/dominio', 'packages/aplicacao', 'packages/contratos', 'packages/ui', 'apps/central'])(
    '%s estende o tsconfig.base.json e entra no tsc -b da raiz',
    (pasta) => {
      expect(lerJson(join(pasta, 'tsconfig.json')).extends).toBe('../../tsconfig.base.json');
      expect(lerJson('tsconfig.json').references).toContainEqual({ path: `./${pasta}` });
    },
  );
});

describe('ENG-123 · diretivas não calam o lint dos caminhos novos', () => {
  it('eslint-disable não tem efeito e é acusado', async () => {
    const regras = await acusar(
      'packages/dominio/src/exemplo.ts',
      'export const ler = (valor: unknown): number => {\n  // eslint-disable-next-line\n  return valor as number;\n};\n',
    );
    expect(regras).toContain('@typescript-eslint/consistent-type-assertions');
  }, LIMITE);

  it('@ts-ignore, @ts-expect-error e @ts-nocheck são acusados', async () => {
    const codigo = '// @ts-nocheck\n// @ts-ignore\nexport const a = 1;\n// @ts-expect-error\nexport const b = 2;\n';
    expect(await acusar('packages/contratos/src/exemplo.ts', codigo)).toContain('@typescript-eslint/ban-ts-comment');
  }, LIMITE);
});

describe('ENG-036 · ENG-037 · ENG-039 · preset strict-type-checked e regras de tipo', () => {
  it('any explícito é acusado', async () => {
    expect(await acusar('packages/contratos/src/exemplo.ts', 'export const ler = (v: any): unknown => v;\n')).toContain(
      '@typescript-eslint/no-explicit-any',
    );
  }, LIMITE);

  it('switch sem todos os casos da união é acusado', async () => {
    const codigo =
      "type Situacao = 'aceito' | 'em_revisao';\nexport const rotular = (s: Situacao): string => {\n  switch (s) {\n    case 'aceito':\n      return 'Aceito';\n  }\n  return '';\n};\n";
    expect(await acusar('apps/central/src/exemplo.ts', codigo)).toContain('@typescript-eslint/switch-exhaustiveness-check');
  }, LIMITE);

  it('as e ! são acusados fora de marca.ts, e as const é livre', async () => {
    const codigo =
      'export const converter = (v: unknown): string => v as string;\nexport const primeiro = (l: readonly string[]): string => l[0]!;\nexport const SITUACOES = [\'aceito\'] as const;\n';
    const regras = await acusar('packages/dominio/src/exemplo.ts', codigo);
    expect(regras).toContain('@typescript-eslint/consistent-type-assertions');
    expect(regras).toContain('@typescript-eslint/no-non-null-assertion');
    expect(await acusar('packages/dominio/src/exemplo.ts', "export const SITUACOES = ['aceito'] as const;\n")).toEqual([]);
  }, LIMITE);

  it('marca.ts é o único arquivo liberado para asserção', async () => {
    const marca = 'packages/dominio/src/compartilhado/marca.ts';
    const regrasDe = async (caminho: string) =>
      ((await eslint.calculateConfigForFile(join(raiz, caminho))) as { rules: Record<string, unknown[]> }).rules;
    expect(readFileSync(join(raiz, marca), 'utf8')).toMatch(/ as Marca</);
    expect((await regrasDe(marca))['@typescript-eslint/consistent-type-assertions']?.[0]).toBe(0);
    expect((await regrasDe(marca))['@typescript-eslint/no-non-null-assertion']?.[0]).toBe(0);
    expect((await regrasDe('packages/dominio/src/compartilhado/datas.ts'))['@typescript-eslint/consistent-type-assertions']).toEqual([
      2,
      { assertionStyle: 'never' },
    ]);
  }, LIMITE);
});

describe('ENG-227 · limites de tamanho por caminho', () => {
  it.each(['packages/dominio/src/exemplo.ts', 'packages/aplicacao/src/exemplo.ts', 'supabase/functions/exemplo.ts'])(
    '%s aceita 30 linhas por função e acusa 31',
    async (caminho) => {
      expect(await acusar(caminho, funcaoComLinhas(30))).not.toContain('max-lines-per-function');
      expect(await acusar(caminho, funcaoComLinhas(31))).toContain('max-lines-per-function');
    },
    LIMITE,
  );

  it('apps/central aceita 60 linhas por função e acusa 61', async () => {
    expect(await acusar('apps/central/src/exemplo.ts', funcaoComLinhas(60))).not.toContain('max-lines-per-function');
    expect(await acusar('apps/central/src/exemplo.ts', funcaoComLinhas(61))).toContain('max-lines-per-function');
  }, LIMITE);

  const funcaoComDecisoes = (decisoes: number) =>
    `export const escolher = (n: number): number => {\n${Array.from({ length: decisoes }, (_, i) => `  if (n === ${i}) return ${i};`).join('\n')}\n  return n;\n};\n`;

  it('domínio aceita complexidade 8 e acusa 9; apps/central aceita 10 e acusa 11', async () => {
    expect(await acusar('packages/aplicacao/src/exemplo.ts', funcaoComDecisoes(7))).not.toContain('complexity');
    expect(await acusar('packages/aplicacao/src/exemplo.ts', funcaoComDecisoes(8))).toContain('complexity');
    expect(await acusar('apps/central/src/exemplo.ts', funcaoComDecisoes(9))).not.toContain('complexity');
    expect(await acusar('apps/central/src/exemplo.ts', funcaoComDecisoes(10))).toContain('complexity');
  }, LIMITE);

  it('mais de 3 parâmetros e profundidade 4 são acusados', async () => {
    const codigo =
      'export const somar = (a: number, b: number, c: number, d: number): number => {\n  if (a) {\n    if (b) {\n      if (c) {\n        if (d) {\n          return d;\n        }\n      }\n    }\n  }\n  return a;\n};\n';
    const regras = await acusar('apps/central/src/exemplo.ts', codigo);
    expect(regras).toContain('max-params');
    expect(regras).toContain('max-depth');
  }, LIMITE);

  it('arquivo com mais de 250 linhas é acusado', async () => {
    const codigo = Array.from({ length: 251 }, (_, i) => `export const V${i} = ${i % 2};`).join('\n');
    expect(await acusar('apps/central/src/exemplo.ts', `${codigo}\n`)).toContain('max-lines');
  }, LIMITE);
});

describe('ENG-226 · ENG-228 a ENG-231 · código limpo', () => {
  it.each(['dados', 'info', 'tmp', 'obj', 'item2', 'helper', 'utils', 'manager', 'service', 'qtd', 'lt', 'cab'])(
    'o nome vazio %s é acusado',
    async (nome) => {
      expect(await acusar('packages/contratos/src/exemplo.ts', `export const ${nome} = 'a';\n`)).toContain('id-denylist');
    },
    LIMITE,
  );

  it('número mágico é acusado no domínio e na aplicação, e constante nomeada é aceita', async () => {
    const codigo = 'export const converter = (kg: number): number => kg / 450;\n';
    expect(await acusar('packages/dominio/src/exemplo.ts', codigo)).toContain('@typescript-eslint/no-magic-numbers');
    expect(await acusar('packages/aplicacao/src/exemplo.ts', codigo)).toContain('@typescript-eslint/no-magic-numbers');
    const nomeado = 'const KG_POR_UA = 450;\nexport const converter = (kg: number): number => kg / KG_POR_UA;\n';
    expect(await acusar('packages/dominio/src/exemplo.ts', nomeado)).toEqual([]);
  }, LIMITE);

  it('número mágico é livre nos testes', async () => {
    expect(await acusar('packages/dominio/src/exemplo.test.ts', 'export const PESO = 2 * 450;\n')).toEqual([]);
  }, LIMITE);

  it.each([
    ['parâmetro booleano', 'export const publicar = (id: string, ehRascunho: boolean): string => (ehRascunho ? id : "");\n'],
    ['booleano com valor padrão', 'export const publicar = (id: string, ehRascunho = false): string => (ehRascunho ? id : "");\n'],
    [
      'opção booleana',
      'export const publicar = ({ id, ehRascunho }: { id: string; ehRascunho: boolean }): string => (ehRascunho ? id : "");\n',
    ],
  ])('%s é acusado', async (_, codigo) => {
    expect(await acusar('packages/aplicacao/src/exemplo.ts', codigo)).toContain('no-restricted-syntax');
  }, LIMITE);

  it('else depois de return e reatribuição de parâmetro são acusados', async () => {
    const codigo =
      'export const ajustar = (lote: { cabecas: number }): number => {\n  lote.cabecas = 0;\n  if (lote.cabecas) {\n    return 1;\n  } else {\n    return 0;\n  }\n};\n';
    const regras = await acusar('packages/aplicacao/src/exemplo.ts', codigo);
    expect(regras).toContain('no-else-return');
    expect(regras).toContain('no-param-reassign');
  }, LIMITE);
});

describe('ENG-011 · ENG-014 · ENG-015 · ENG-216 · importações e globais proibidas', () => {
  it.each(['react', 'zod', '@supabase/supabase-js', 'dexie', 'node:fs', '@central/aplicacao'])(
    'o domínio não importa %s',
    async (modulo) => {
      expect(await acusar('packages/dominio/src/exemplo.ts', `export * from '${modulo}';\n`)).toContain('no-restricted-imports');
    },
    LIMITE,
  );

  it('a aplicação importa o domínio e não importa zod', async () => {
    expect(await acusar('packages/aplicacao/src/exemplo.ts', "export * from '@central/dominio';\n")).not.toContain(
      'no-restricted-imports',
    );
    expect(await acusar('packages/aplicacao/src/exemplo.ts', "export * from 'zod';\n")).toContain('no-restricted-imports');
  }, LIMITE);

  it.each(['window', 'document', 'localStorage', 'fetch', 'indexedDB', 'Deno'])(
    'o domínio não usa o global %s',
    async (global) => {
      expect(await acusar('packages/dominio/src/exemplo.ts', `export const ler = (): unknown => ${global};\n`)).toContain(
        'no-restricted-globals',
      );
    },
    LIMITE,
  );

  it('caminho interno de outro pacote é acusado', async () => {
    expect(await acusar('apps/central/src/exemplo.ts', "export * from '@central/dominio/src/index';\n")).toContain(
      'no-restricted-imports',
    );
  }, LIMITE);

  it('Supabase só no adaptador de plataforma', async () => {
    const codigo = "export * from '@supabase/supabase-js';\n";
    expect(await acusar('apps/central/src/funcionalidades/carteira/exemplo.ts', codigo)).toContain('no-restricted-imports');
    expect(await acusar('packages/ui/src/exemplo.ts', codigo)).toContain('no-restricted-imports');
    expect(await acusar('supabase/functions/registrar-eventos/exemplo.ts', codigo)).toContain('no-restricted-imports');
    expect(await acusar('apps/central/src/plataforma/supabase.ts', codigo)).not.toContain('no-restricted-imports');
  }, LIMITE);

  it.each([
    ['Date.now()', 'no-restricted-properties'],
    ['new Date().getTime()', 'no-restricted-syntax'],
    ['crypto.randomUUID()', 'no-restricted-properties'],
  ])('%s no domínio e na aplicação falha no lint', async (expressao, regra) => {
    const codigo = `export const gerar = (): unknown => ${expressao};\n`;
    expect(await acusar('packages/dominio/src/exemplo.ts', codigo)).toContain(regra);
    expect(await acusar('packages/aplicacao/src/exemplo.ts', codigo)).toContain(regra);
  }, LIMITE);

  it('relógio e ids só nos adaptadores relogio.ts e ids.ts', async () => {
    const codigo = 'export const lerAgora = (): number => Date.now() + new Date().getTime();\n';
    expect(await acusar('apps/central/src/plataforma/ids.ts', codigo)).toEqual([]);
    expect(await acusar('apps/central/src/funcionalidades/carteira/exemplo.ts', codigo)).toContain(
      'no-restricted-properties',
    );
  }, LIMITE);

  it('new Date com valor é livre', async () => {
    const codigo = 'export const converter = (iso: string): number => new Date(iso).getTime();\n';
    expect(await acusar('packages/dominio/src/exemplo.ts', codigo)).toEqual([]);
  }, LIMITE);
});

describe('ENG-044 · sem exportação default nos módulos novos', () => {
  it('export default é acusado', async () => {
    expect(await acusar('packages/ui/src/exemplo.ts', 'const a = 1;\nexport default a;\n')).toContain('no-restricted-syntax');
  }, LIMITE);

  it('arquivo de configuração da ferramenta pode exportar default', async () => {
    expect(await acusar('apps/central/exemplo.config.ts', 'const configuracao = {};\nexport default configuracao;\n')).toEqual(
      [],
    );
  }, LIMITE);
});

describe('D-735 · o lint do legado segue informativo e não recebe as regras novas', () => {
  it('arquivo do legado não é acusado pelas regras da Central', async () => {
    const regras = await acusar('src/lib/exemplo.ts', 'export default function f(v: boolean) { return v ? 450 : Date.now(); }\n');
    expect(regras).toEqual([]);
  }, LIMITE);

  it('lint:central bloqueia só os caminhos novos e o lint do legado continua informativo no CI', () => {
    const scripts = lerJson('package.json').scripts;
    expect(scripts['lint:central']).toBe(
      'eslint --max-warnings 0 --no-error-on-unmatched-pattern packages apps/central supabase/functions',
    );
    const ci = readFileSync(join(raiz, '.github/workflows/ci.yml'), 'utf8');
    expect(ci).toMatch(/run: pnpm lint\n\s+continue-on-error: true/);
    expect(ci).toMatch(/run: pnpm lint:central\n(?!\s+continue-on-error)/);
  });
});

describe('D-734 · formatador dos caminhos novos', () => {
  it('o Prettier confere só os caminhos novos e o CI roda formatar:conferir', async () => {
    expect(lerJson('package.json').scripts['formatar:conferir']).toBe('prettier --check .');
    expect(await prettier.getFileInfo(join(raiz, 'packages/dominio/src/index.ts'), { ignorePath: join(raiz, '.prettierignore') })).toMatchObject({ ignored: false });
    expect(await prettier.getFileInfo(join(raiz, 'src/App.tsx'), { ignorePath: join(raiz, '.prettierignore') })).toMatchObject({ ignored: true });
    expect(readFileSync(join(raiz, '.github/workflows/ci.yml'), 'utf8')).toContain('run: pnpm formatar:conferir');
  });

  it('código fora do formato é acusado', async () => {
    const opcoes = await prettier.resolveConfig(join(raiz, 'packages/dominio/src/index.ts'));
    expect(await prettier.check('export const a = {b:1}\n', { ...opcoes, parser: 'typescript' })).toBe(false);
    expect(await prettier.check('export const a = { b: 1 };\n', { ...opcoes, parser: 'typescript' })).toBe(true);
  });
});
