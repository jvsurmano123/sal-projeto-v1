import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const raiz = resolve(__dirname, '../..');
const pastaDasFunctions = join(raiz, 'supabase/functions');
const ler = (caminho: string) => readFileSync(join(raiz, caminho), 'utf8');
const lerJson = <T>(caminho: string) => JSON.parse(ler(caminho)) as T;

type DenoJson = {
  imports: Record<string, string>;
  nodeModulesDir: string;
  lock: { path: string; frozen: boolean };
  tasks: Record<string, string>;
};

type TsconfigDasFunctions = { compilerOptions: { paths: Record<string, string[]>; types: string[] } };

const denoJson = lerJson<DenoJson>('supabase/functions/deno.json');
const tsconfig = lerJson<TsconfigDasFunctions>('supabase/functions/tsconfig.json');
const ci = ler('.github/workflows/ci.yml');

const DENO_DO_EDGE_RUNTIME_DA_CLI: Record<string, string> = { '2.122.1': '2.1.4' };

const pacotesDaCentral = ['aplicacao', 'contratos', 'dominio'] as const;

const entradaDoPacote = (pacote: string) => {
  const { exports } = lerJson<{ exports: Record<string, string> }>(`packages/${pacote}/package.json`);
  return join(raiz, `packages/${pacote}`, exports['.']);
};

const versaoNoLockfile = (nome: string) =>
  new RegExp(`^  '?${nome.replace('/', '\\/')}@(\\d+\\.\\d+\\.\\d+)'?:`, 'm').exec(ler('pnpm-lock.yaml'))?.[1];

describe('ENG-011 · #208 · mapa de importações do Deno para os pacotes @central/*', () => {
  it.each(pacotesDaCentral)('@central/%s aponta para a mesma entrada do package.json, no Deno e no tsconfig', (pacote) => {
    const entrada = entradaDoPacote(pacote);

    expect(resolve(pastaDasFunctions, denoJson.imports[`@central/${pacote}`])).toBe(entrada);
    expect(tsconfig.compilerOptions.paths[`@central/${pacote}`].map((caminho) => resolve(pastaDasFunctions, caminho))).toEqual([
      entrada,
    ]);
    expect(existsSync(entrada)).toBe(true);
  });

  it('ENG-206 · zod e supabase-js do Deno têm a mesma versão exata do pnpm', () => {
    const { dependencies } = lerJson<{ dependencies: Record<string, string> }>('packages/contratos/package.json');

    expect(denoJson.imports.zod).toBe(`npm:zod@${dependencies.zod}`);
    expect(denoJson.imports['@supabase/supabase-js']).toBe(
      `npm:@supabase/supabase-js@${versaoNoLockfile('@supabase/supabase-js')}`,
    );
  });

  it('ENG-206 · o lockfile do Deno é congelado e não há node_modules nas functions', () => {
    expect(denoJson.lock).toEqual({ path: './deno.lock', frozen: true });
    expect(denoJson.nodeModulesDir).toBe('none');
    expect(existsSync(join(pastaDasFunctions, 'deno.lock'))).toBe(true);
  });

  it('cada pacote também é mapeado como pasta, para a CLI do Supabase montar a pasta inteira no edge-runtime', () => {
    for (const pacote of pacotesDaCentral) {
      expect(resolve(pastaDasFunctions, denoJson.imports[`@central/${pacote}/`])).toBe(join(raiz, `packages/${pacote}/src`));
    }
  });

  it('sem sloppy-imports, que o edge-runtime ignora: todo import relativo dos pacotes tem extensão', () => {
    expect(denoJson).not.toHaveProperty('unstable');
    const conferencia = spawnSync(process.execPath, [join(raiz, 'scripts/adicionar-extensoes-ts.mjs'), '--conferir'], {
      encoding: 'utf8',
    });
    expect(conferencia.stderr).toBe('');
    expect(conferencia.status).toBe(0);
  });
});

describe('ENG-103 · ENG-120 · #208 · job de contrato das Edge Functions no CI', () => {
  const job = ci.split(/^ {2}edge-functions:$/m)[1]?.split(/^ {2}[a-z-]+:$/m)[0] ?? '';

  it('o job existe, é bloqueante e roda deno check e os testes de contrato', () => {
    expect(job).toContain('working-directory: supabase/functions');
    expect(job).toContain('run: deno task verificar');
    expect(job).toContain('run: deno task testar');
    expect(job).not.toContain('continue-on-error');
  });

  it('deno check cobre o domínio, a aplicação, os contratos e a entrada das functions', () => {
    for (const pacote of pacotesDaCentral) expect(denoJson.tasks.verificar).toContain(`packages/${pacote}/src/index.ts`);
    expect(denoJson.tasks.verificar).toContain('_compartilhado/servir.ts');
    expect(denoJson.tasks.verificar.split(' ')).toContain('*/index.ts');
    expect(denoJson.tasks.verificar).not.toMatch(/(^| )[a-z][a-z-]*\/index\.ts/);
  });

  it('o Deno do CI é o mesmo do edge-runtime da CLI do Supabase fixada em scripts/banco.sh', () => {
    const versaoDaCli = /^VERSAO_CLI=(.+)$/m.exec(ler('scripts/banco.sh'))?.[1] ?? '';

    expect(job).toContain(`deno-version: ${DENO_DO_EDGE_RUNTIME_DA_CLI[versaoDaCli]}`);
  });
});
