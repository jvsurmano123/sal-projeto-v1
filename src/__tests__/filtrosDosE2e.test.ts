import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import picomatch from 'picomatch';

const RAIZ = resolve(__dirname, '../..');
const ci = readFileSync(resolve(RAIZ, '.github/workflows/ci.yml'), 'utf8');

function lerFiltros(texto: string): Record<string, string[]> {
  const linhas = texto.split('\n');
  const inicio = linhas.findIndex((linha) => /^ {10}filters: \|$/.test(linha));
  const filtros: Record<string, string[]> = {};
  let atual: string | undefined;
  for (const linha of linhas.slice(inicio + 1)) {
    if (!/^ {12}/.test(linha)) break;
    const nome = /^ {12}([\w-]+):$/.exec(linha);
    if (nome !== null) {
      atual = nome[1];
      filtros[atual] = [];
      continue;
    }
    const padrao = /^ {14}- '(.+)'$/.exec(linha);
    if (padrao !== null && atual !== undefined) filtros[atual].push(padrao[1]);
  }
  return filtros;
}

function job(nome: string): string {
  return ci.split(new RegExp(`^ {2}${nome}:$`, 'm'))[1]?.split(/^ {2}[a-z-]+:$/m)[0] ?? '';
}

function matcher(padroes: string[]): (caminho: string) => boolean {
  const casaPositivo = padroes
    .filter((padrao) => !padrao.startsWith('!'))
    .map((padrao) => picomatch(padrao, { dot: true }));
  const casaNegativo = padroes
    .filter((padrao) => padrao.startsWith('!'))
    .map((padrao) => picomatch(padrao.slice(1), { dot: true }));
  return (caminho) => casaPositivo.some((casa) => casa(caminho)) && !casaNegativo.some((casa) => casa(caminho));
}

const filtros = lerFiltros(ci);

const caminhosDeExemplo: ReadonlyArray<[string, boolean, boolean]> = [
  ['docs/engenharia/manual.md', false, false],
  ['README.md', false, false],
  ['supabase/tests/central_acesso.sql', false, false],
  ['supabase/tests/replica_local/montar.sh', false, false],
  ['scripts/importar-app-atual.mjs', false, false],
  ['apps/central/src/app/ambiente.ts', true, true],
  ['apps/central/e2e/campo.spec.ts', true, true],
  ['packages/dominio/src/fazenda.ts', true, true],
  ['packages/ui/src/botao.tsx', true, true],
  ['supabase/config.toml', true, true],
  ['supabase/migrations/20261210120000_central_nova.sql', true, true],
  ['supabase/seed/fazenda_tipica.sql', true, true],
  ['scripts/banco.sh', true, true],
  ['scripts/semear-banco.mjs', true, true],
  ['.github/workflows/ci.yml', true, true],
  ['pnpm-lock.yaml', true, true],
  ['supabase/functions/registrar-eventos/index.ts', false, true],
];

describe('A1.7 · os E2E só rodam quando o PR mexe no que eles cobrem', () => {
  it('declara um filtro próprio para cada E2E, com os caminhos que o job usa', () => {
    expect(Object.keys(filtros)).toEqual(
      expect.arrayContaining(['pacotes', 'app', 'ui', 'banco', 'e2e_acesso', 'e2e_campo', 'functions', 'ci']),
    );
    expect(filtros.e2e_acesso).toContain('apps/central/**');
    expect(filtros.e2e_acesso).toContain('supabase/migrations/**');
    expect(filtros.e2e_campo).toContain('apps/central/**');
    expect(filtros.e2e_campo).toContain('supabase/functions/**');
    expect(filtros.e2e_acesso).not.toContain('supabase/functions/**');
    expect(filtros.e2e_acesso).not.toContain('supabase/tests/**');
    expect(filtros.e2e_campo).not.toContain('supabase/tests/**');
  });

  it.each(caminhosDeExemplo)('o caminho %s roda acesso=%s e campo=%s', (caminho, acesso, campo) => {
    expect(matcher(filtros.e2e_acesso)(caminho), `e2e_acesso: ${caminho}`).toBe(acesso);
    expect(matcher(filtros.e2e_campo)(caminho), `e2e_campo: ${caminho}`).toBe(campo);
  });

  it('a condição dos dois jobs usa o filtro novo, e não mais banco nem pacotes, também em PR do próprio repo', () => {
    for (const [nome, filtro] of [
      ['central-acesso', 'e2e_acesso'],
      ['central-campo', 'e2e_campo'],
    ]) {
      const texto = job(nome);
      expect(texto, nome).toContain(
        `if: \${{ (github.event_name == 'push' || (github.event_name == 'pull_request' && github.event.pull_request.head.repo.full_name == github.repository)) && needs.mudancas.outputs.${filtro} == 'true' }}`,
      );
      expect(texto, nome).not.toMatch(/outputs\.(banco|pacotes|app|functions|ci) ==/);
    }
  });

  it('os E2E rodam em push e em pull_request do próprio repo quando o caminho muda', () => {
    expect(job('mudancas')).toContain('e2e_acesso: ${{ steps.filtro.outputs.e2e_acesso }}');
    expect(job('mudancas')).toContain('e2e_campo: ${{ steps.filtro.outputs.e2e_campo }}');
    for (const nome of ['central-acesso', 'central-campo']) {
      expect(job(nome), nome).toContain('github.event.pull_request.head.repo.full_name == github.repository');
      expect(job(nome), nome).toMatch(/needs\.mudancas\.outputs\.e2e_(acesso|campo) == 'true'/);
    }
  });

  it('o banco roda em push e em PR do próprio repo quando o filtro muda; Edge Functions mantêm a regra', () => {
    expect(job('banco')).toContain(
      "if: \${{ github.event_name == 'push' || (github.event_name == 'pull_request' && github.event.pull_request.head.repo.full_name == github.repository && needs.mudancas.outputs.banco == 'true') }}",
    );
    expect(job('edge-functions')).toContain(
      "if: \${{ github.event_name == 'push' || needs.mudancas.outputs.pacotes == 'true' || needs.mudancas.outputs.functions == 'true' || needs.mudancas.outputs.ci == 'true' }}",
    );
  });

  it('SAA-79 · banco, central-acesso e central-campo nunca rodam em pull_request de fork', () => {
    for (const [nome, filtro] of [
      ['banco', 'banco'],
      ['central-acesso', 'e2e_acesso'],
      ['central-campo', 'e2e_campo'],
    ] as const) {
      const texto = job(nome);
      const linha = texto.split('\n').find((item) => item.trim().startsWith('if:')) ?? '';
      expect(linha, nome).toContain('github.event.pull_request.head.repo.full_name == github.repository');
      expect(linha, nome).toContain(`needs.mudancas.outputs.${filtro} == 'true'`);
      expect(linha, nome).not.toContain('!= github.repository');
    }
  });
});
