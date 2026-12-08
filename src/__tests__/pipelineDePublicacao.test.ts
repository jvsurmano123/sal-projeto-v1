import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const raiz = resolve(__dirname, '../..');
const ler = (caminho: string) => readFileSync(resolve(raiz, caminho), 'utf8');
const publicar = ler('.github/workflows/publicar.yml');

const versaoDaCliDoSupabase = /^VERSAO_CLI=(.+)$/m.exec(ler('scripts/banco.sh'))?.[1] ?? '';
const versaoDaCliDaVercel = /vercel@(\d+\.\d+\.\d+)/.exec(publicar)?.[1] ?? '';

describe('D-998 · D-1004 · o workflow de publicação', () => {
  it('substitui os dois workflows antigos e dispara depois do CI, na main', () => {
    expect(() => ler('.github/workflows/migrations-nucleo-producao.yml')).toThrow();
    expect(() => ler('.github/workflows/fumaca-central.yml')).toThrow();
    expect(publicar).toMatch(/^name: Publicar$/m);
    expect(publicar).toMatch(/workflow_run:\n\s+workflows: \[CI\]\n\s+types: \[completed\]\n\s+branches: \[main\]/);
    expect(publicar).toMatch(/github\.event\.workflow_run\.conclusion == 'success'/);
    expect(publicar).not.toMatch(/workflow_dispatch/);
    expect(publicar).not.toMatch(/^\s+inputs:/m);
  });

  it('roda em fila, sem cancelar a execução em curso', () => {
    expect(publicar).toMatch(/concurrency:\n\s+group: publicar\n\s+cancel-in-progress: false/);
  });

  it('publica a homologação antes da produção, cada uma no seu environment', () => {
    expect(publicar).toMatch(/homologacao-avaliar:[\s\S]*?environment: homologacao/);
    expect(publicar).toMatch(/\n {2}homologacao:\n[\s\S]*?needs: \[homologacao-avaliar, homologacao-aprovar-destrutivas\]/);
    expect(publicar).toMatch(/\n {2}producao-avaliar:\n[\s\S]*?needs: homologacao\n/);
    expect(publicar).toMatch(/\n {2}producao:\n[\s\S]*?needs: \[producao-avaliar, producao-aprovar-destrutivas\]/);
    expect(publicar).toMatch(/environment: producao-destrutiva/);
  });

  it('a aprovação do dono vem antes de aplicar e o aplicador confere de novo', () => {
    expect(publicar).toMatch(/\n {2}homologacao-aprovar-destrutivas:\n[\s\S]*?if: \$\{\{ needs\.homologacao-avaliar\.outputs\.destrutivas == 'true' \}\}/);
    expect(publicar).toMatch(/\n {2}producao-aprovar-destrutivas:\n[\s\S]*?if: \$\{\{ needs\.producao-avaliar\.outputs\.destrutivas == 'true' \}\}/);
    expect(publicar).toContain(
      "MIGRATIONS_DESTRUTIVAS_APROVADAS: ${{ needs.homologacao-aprovar-destrutivas.result == 'success' }}",
    );
    expect(publicar).toContain(
      "MIGRATIONS_DESTRUTIVAS_APROVADAS: ${{ needs.producao-aprovar-destrutivas.result == 'success' }}",
    );
    expect(publicar.match(/scripts\/classificar-migrations\.mjs/g)).toHaveLength(2);
    expect(publicar.match(/scripts\/aplicar-migrations-nucleo\.mjs --aplicar/g)).toHaveLength(2);
  });

  it('aplica banco, funções e site, nessa ordem, no mesmo SHA', () => {
    const homologacao = publicar.slice(publicar.indexOf('\n  homologacao:'), publicar.indexOf('\n  producao-avaliar:'));
    const posicoes = [
      homologacao.indexOf('scripts/aplicar-migrations-nucleo.mjs --aplicar'),
      homologacao.indexOf('functions deploy'),
      homologacao.indexOf('vercel@'),
      homologacao.indexOf('test:fumaca'),
      homologacao.indexOf('scripts/sondar-funcoes.mjs'),
    ];
    expect(posicoes).toEqual([...posicoes].sort((a, b) => a - b));
    expect(posicoes.every((posicao) => posicao > 0)).toBe(true);
    expect(publicar.match(/ref: \$\{\{ github\.event\.workflow_run\.head_sha \}\}/g)).toHaveLength(4);
    expect(publicar).toContain('SHA_DA_EXECUCAO: ${{ github.event.workflow_run.head_sha }}');
    expect(publicar).toContain('--meta sha_da_execucao="$SHA_DA_EXECUCAO"');
  });

  it('o site sobe pelo vercel deploy --prebuilt --prod, com a CLI fixada', () => {
    expect(versaoDaCliDaVercel).toMatch(/^\d+\.\d+\.\d+$/);
    expect(publicar.match(/vercel@\d+\.\d+\.\d+/g)).toEqual(
      Array.from({ length: 6 }, () => `vercel@${versaoDaCliDaVercel}`),
    );
    expect(publicar).toMatch(/vercel@\d+\.\d+\.\d+ pull --yes --environment=production/);
    expect(publicar).toMatch(/vercel@\d+\.\d+\.\d+ build --prod/);
    expect(publicar.match(/vercel@\d+\.\d+\.\d+ deploy --prebuilt --prod/g)).toHaveLength(2);
  });

  it('as funções sobem com a CLI do Supabase na versão do supabase/functions/README.md', () => {
    expect(versaoDaCliDoSupabase).toBe('2.122.1');
    expect(publicar).toContain(`supabase@${versaoDaCliDoSupabase} functions deploy`);
    expect(ler('supabase/functions/README.md')).toContain(versaoDaCliDoSupabase);
  });

  it('grava o Vault e expõe o schema central nos dois ambientes', () => {
    expect(publicar.match(/scripts\/gravar-vault-do-pg-net\.mjs/g)).toHaveLength(2);
    expect(publicar.match(/scripts\/expor-schema-central\.mjs/g)).toHaveLength(2);
  });

  it('a fumaça só roda com os segredos e, sem eles, o aviso aparece', () => {
    expect(publicar).toContain("if: ${{ env.FUMACA_EMAIL != '' && env.FUMACA_SENHA != '' && env.FUMACA_SEGREDO_TOTP != '' }}");
    expect(publicar).toContain("if: ${{ env.FUMACA_EMAIL == '' || env.FUMACA_SENHA == '' || env.FUMACA_SEGREDO_TOTP == '' }}");
    expect(publicar.match(/::warning::/g)).toHaveLength(2);
    expect(publicar).toContain('FUMACA_URL: ${{ steps.site.outputs.endereco }}');
  });

  it('não lê o segredo antigo PRODUCAO_BANCO_URL', () => {
    expect(publicar).not.toContain('PRODUCAO_BANCO_URL');
    expect(publicar.match(/secrets\.BANCO_URL/g)).toHaveLength(6);
    expect(publicar).toContain('vars.SUPABASE_PROJECT_REF');
  });

  it('o projeto Vercel da Central não publica mais pelo Git', () => {
    const vercel = JSON.parse(ler('apps/central/vercel.json')) as {
      ignoreCommand?: string;
      git?: { deploymentEnabled?: unknown };
    };
    expect(vercel.ignoreCommand).toBeUndefined();
    expect(vercel.git?.deploymentEnabled).toBe(false);
  });
});
