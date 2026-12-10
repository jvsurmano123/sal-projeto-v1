import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { classificarNovasDoPr, linhasDoResumo, novasDoNucleo } from '../../scripts/classificar-migrations-do-pr.mjs';

const RAIZ = resolve(__dirname, '../..');
const ci = readFileSync(resolve(RAIZ, '.github/workflows/ci.yml'), 'utf8');

function job(nome: string): string {
  return ci.split(new RegExp(`^ {2}${nome}:$`, 'm'))[1]?.split(/^ {2}[a-z-]+:$/m)[0] ?? '';
}

function raizCom(migrations: Record<string, string>): string {
  const raiz = mkdtempSync(join(tmpdir(), 'migrations-do-pr-'));
  mkdirSync(join(raiz, 'supabase/migrations'), { recursive: true });
  for (const [arquivo, sql] of Object.entries(migrations)) {
    writeFileSync(join(raiz, 'supabase/migrations', arquivo), sql);
  }
  return raiz;
}

const daMain = ['20261210110000_central_ja_na_main.sql'];

describe('D-1024 · a classificação das migrations novas do PR, sem banco', () => {
  it('considera só as migrations do núcleo que não estão na main', () => {
    const novas = novasDoNucleo(daMain, [
      '20261210110000_central_ja_na_main.sql',
      '20261210120000_central_nova.sql',
      '20261210120001_migracao_outra.sql',
      '20261210120002_mudanca_qualquer.sql',
    ]);
    expect(novas.map((migracao) => migracao.arquivo)).toEqual([
      '20261210120000_central_nova.sql',
      '20261210120001_migracao_outra.sql',
    ]);
  });

  it('separa as que ficam fora da lista de permitidos e explica o comando', () => {
    const raiz = raizCom({
      '20261210120000_central_limpa.sql': 'CREATE TABLE central.prova (\n  id uuid PRIMARY KEY\n);\n',
      '20261210120001_central_suja.sql': 'UPDATE central.prova SET id = id;\n',
    });
    const resultado = classificarNovasDoPr({
      raiz,
      daMain,
      doPullRequest: ['20261210120000_central_limpa.sql', '20261210120001_central_suja.sql'],
    });
    expect(resultado.novas).toHaveLength(2);
    expect(resultado.fora.map((migracao) => migracao.arquivo)).toEqual(['20261210120001_central_suja.sql']);
    const linhas = linhasDoResumo(resultado);
    expect(linhas[0]).toContain('20261210120000_central_limpa.sql');
    expect(linhas[0]).toContain('20261210120001_central_suja.sql');
    expect(linhas.join('\n')).toContain(
      '20261210120001_central_suja.sql — UPDATE central.prova SET id: UPDATE altera dado existente',
    );
  });

  it('diz no resumo quando todas as migrations novas estão dentro da lista', () => {
    const raiz = raizCom({
      '20261210120000_central_limpa.sql': 'GRANT SELECT ON central.prova TO authenticated;\n',
    });
    const resultado = classificarNovasDoPr({ raiz, daMain, doPullRequest: ['20261210120000_central_limpa.sql'] });
    expect(resultado.fora).toEqual([]);
    expect(linhasDoResumo(resultado)).toEqual([
      'migrations novas do PR: 20261210120000_central_limpa.sql',
      'todas dentro da lista de permitidos (D-1024)',
    ]);
  });

  it('não tem o que classificar num PR sem migration nova', () => {
    const resultado = classificarNovasDoPr({ raiz: RAIZ, daMain, doPullRequest: daMain });
    expect(resultado.novas).toEqual([]);
    expect(linhasDoResumo(resultado)).toEqual(['migrations novas do PR: nenhuma']);
  });
});

describe('D-1024 · o CI prova a publicação antes do disparo manual', () => {
  it('o job verificacoes-rapidas roda o classificador no PR, com o histórico inteiro, e não bloqueia por achado', () => {
    const texto = job('verificacoes-rapidas');
    const passo = texto.split(/^ {6}- /m).find((trecho) => trecho.includes('classificar-migrations-do-pr.mjs')) ?? '';
    expect(texto).toContain('fetch-depth: 0');
    expect(passo).toContain("if: \${{ !cancelled() && github.event_name == 'pull_request' }}");
    expect(passo).toContain('run: node scripts/classificar-migrations-do-pr.mjs');
    expect(passo).not.toContain('pnpm');
    expect(passo).not.toContain('continue-on-error');
  });

  it('o job banco aplica todas as migrations do zero sobre a réplica', () => {
    const texto = job('banco');
    expect(texto).toContain('run: pnpm banco:subir');
    expect(texto).toContain('run: pnpm banco:testar');
    expect(texto).toContain('run: pnpm verificar:migrations');
  });

  it('o job build faz o site com as variáveis fictícias da produção e da homologação', () => {
    const texto = job('build');
    expect(texto).toContain('VITE_AMBIENTE: producao');
    expect(texto).toContain('VITE_AMBIENTE: homologacao');
    expect(texto).toContain('run: pnpm --filter @central/app build');
    expect(texto).toContain('run: pnpm --filter @central/app exec vite build --outDir dist-homologacao');
    expect(texto).toContain('run: node scripts/verificar-faixa-de-ambiente.mjs\n');
    expect(texto).toContain('apps/central/dist-homologacao --exigir');
  });

  it('as variáveis do build são fictícias e ficam no topo do arquivo', () => {
    expect(ci).toContain('VITE_SUPABASE_URL: https://example.supabase.co');
    expect(ci).toContain('VITE_SUPABASE_ANON_KEY: dummy');
    expect(ci).toContain('VITE_ENDERECO_DO_APP_ATUAL: https://app-atual.example/');
  });
});
