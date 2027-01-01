import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const PASTA_DO_APP = dirname(fileURLToPath(import.meta.url));
const CI = readFileSync(join(PASTA_DO_APP, '../../.github/workflows/ci.yml'), 'utf8');
const ARQUIVO_DE_TESTE = /\.(test|spec)\.[cm]?[jt]sx?$/;

type Parte = { readonly nome: string; readonly suite: string; readonly arquivos: ReadonlyArray<string> };

function job(nome: string): string {
  const depois = CI.split(`\n  ${nome}:\n`)[1] ?? '';
  return depois.split(/\n {2}[a-z][a-z0-9-]*:\n/)[0] ?? '';
}

function partesDoE2e(): ReadonlyArray<Parte> {
  const matriz = job('central-e2e').split('        include:\n')[1]?.split('\n    env:\n')[0] ?? '';
  return matriz
    .split('          - parte: ')
    .slice(1)
    .map((texto) => ({
      nome: texto.split('\n')[0] ?? '',
      suite: /suite: (\S+)/.exec(texto)?.[1] ?? '',
      arquivos: (/arquivos: (?:>-)?([\s\S]*?)(?:\n {12}\w+: |$)/.exec(texto)?.[1] ?? '').trim().split(/\s+/),
    }));
}

function arquivosDaSuite(suite: string): ReadonlyArray<string> {
  return readdirSync(join(PASTA_DO_APP, 'tests', suite), { recursive: true, encoding: 'utf8' })
    .map((arquivo) => arquivo.replaceAll('\\', '/'))
    .filter((arquivo) => ARQUIVO_DE_TESTE.test(arquivo))
    .map((arquivo) => arquivo.replace(ARQUIVO_DE_TESTE, ''))
    .sort();
}

describe('SAA-266 · os E2E divididos em partes no CI não perdem nem repetem teste', () => {
  it.each(['campo', 'passeio'])('cada arquivo de tests/%s está em exatamente uma parte', (suite) => {
    const divididos = partesDoE2e()
      .filter((parte) => parte.suite === suite)
      .flatMap(({ arquivos }) => arquivos)
      .sort();
    expect(divididos).toEqual(arquivosDaSuite(suite));
  });

  it('só há partes do campo e do passeio, e cada uma tem nome e portas próprios', () => {
    const partes = partesDoE2e();
    const deslocamentos = [...job('central-e2e').matchAll(/deslocamento: '(\d+)'/g)].map(([, valor]) => valor);
    expect(new Set(partes.map(({ suite }) => suite))).toEqual(new Set(['campo', 'passeio']));
    expect(new Set(partes.map(({ nome }) => nome)).size).toBe(partes.length);
    expect(new Set(deslocamentos).size).toBe(partes.length);
  });

  it('o push roda em uma parte só, e o acesso e o núcleo seguem no central-acesso', () => {
    expect(job('central-e2e').match(/push: true/g)).toHaveLength(1);
    expect(job('central-e2e')).toContain('test:e2e:push');
    for (const suite of ['test:integracao', 'test:e2e:acesso', 'test:e2e:nucleo']) {
      expect(job('central-acesso')).toContain(suite);
    }
  });

  it('o central-campo sempre roda e fica vermelho sem todas as partes verdes, salvo fora do escopo', () => {
    const texto = job('central-campo');
    const partesVerdes = 'test "${{ needs.central-e2e.result }}" = "success"';
    const foraDoEscopo = 'test "${{ needs.mudancas.outputs.e2e_campo }}" = "false"';
    const ultimoPasso = texto.split('      - name: ').at(-1) ?? '';
    expect(texto).toContain('needs: [mudancas, central-e2e]');
    expect(texto).toMatch(/\n {4}if: always\(\)\n/);
    expect(ultimoPasso).toContain(`run: ${partesVerdes} || ${foraDoEscopo}\n`);
    expect(ultimoPasso).not.toMatch(/\n {8}if:/);
    expect(texto + job('central-e2e')).not.toContain('continue-on-error');
  });

  it('o testes só fica verde com todas as partes verdes', () => {
    expect(job('testes')).toContain('needs: [testes-base, testes-central]');
    expect(job('testes')).toContain('if: always()');
    expect(job('testes')).toContain(
      'run: test "${{ needs.testes-base.result }} ${{ needs.testes-central.result }}" = "success success"',
    );
    expect(job('testes-central')).toContain('--shard=${{ matrix.parte }}/${{ strategy.job-total }}');
    expect(job('testes-base') + job('testes-central')).not.toContain('continue-on-error');
  });
});
