import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const RAIZ = resolve(__dirname, '../..');

function ler(caminho: string): string {
  return readFileSync(resolve(RAIZ, caminho), 'utf8');
}

function secoesDoToml(texto: string): Map<string, Map<string, string>> {
  const secoes = new Map<string, Map<string, string>>();
  let atual = new Map<string, string>();
  secoes.set('', atual);
  for (const linha of texto.split('\n').map((l) => l.trim())) {
    const cabecalho = /^\[([^\]]+)\]$/.exec(linha);
    if (cabecalho) {
      atual = new Map<string, string>();
      secoes.set(cabecalho[1], atual);
      continue;
    }
    const par = /^([a-z_]+)\s*=\s*(.+)$/.exec(linha);
    if (par) atual.set(par[1], par[2]);
  }
  return secoes;
}

const config = secoesDoToml(ler('supabase/config.toml'));
const scriptBanco = ler('scripts/banco.sh');
const scriptsPnpm: Record<string, string> = JSON.parse(ler('package.json')).scripts;
const ci = ler('.github/workflows/ci.yml');

function ligado(secao: string): string | undefined {
  return config.get(secao)?.get('enabled');
}

describe('D-731 · Supabase local enxuto (issue #199)', () => {
  it.each(['studio', 'realtime', 'analytics', 'local_smtp', 'db.pooler'])(
    'desliga o serviço %s, que a Fase 0 não usa',
    (secao) => {
      expect(ligado(secao)).toBe('false');
    },
  );

  it.each(['api', 'auth', 'edge_runtime'])('mantém ligado o serviço %s', (secao) => {
    expect(ligado(secao)).toBe('true');
  });

  it('D-175 · mantém ligado o storage, onde fica o bucket privado dos PDFs de entrega (#318)', () => {
    expect(ligado('storage')).toBe('true');
    const excluidos = /FORA_DO_ENXUTO=(\S+)/.exec(scriptBanco)?.[1].split(',') ?? [];
    expect(excluidos).not.toEqual(expect.arrayContaining(['storage-api']));
  });

  it('usa o Postgres 17, a mesma major de produção', () => {
    expect(config.get('db')?.get('major_version')).toBe('17');
  });

  it('não aplica as migrations antigas na subida: a réplica as aplica no banco:testar', () => {
    expect(ligado('db.migrations')).toBe('false');
    expect(ligado('db.seed')).toBe('false');
  });

  it('exclui na subida os containers que o config.toml não desliga', () => {
    const excluidos = /FORA_DO_ENXUTO=(\S+)/.exec(scriptBanco)?.[1].split(',') ?? [];
    expect(excluidos).toEqual(
      expect.arrayContaining(['studio', 'postgres-meta', 'imgproxy', 'mailpit', 'logflare', 'vector', 'supavisor']),
    );
    expect(excluidos).not.toEqual(expect.arrayContaining(['gotrue']));
    expect(excluidos).not.toEqual(expect.arrayContaining(['postgrest']));
    expect(excluidos).not.toEqual(expect.arrayContaining(['edge-runtime']));
    expect(excluidos).not.toEqual(expect.arrayContaining(['kong']));
  });

  it('fixa a versão exata da CLI do Supabase (ENG-206)', () => {
    expect(scriptBanco).toMatch(/^VERSAO_CLI=\d+\.\d+\.\d+$/m);
  });

  it.each(['subir', 'derrubar', 'testar', 'status'])('tem o script pnpm banco:%s', (comando) => {
    expect(scriptsPnpm[`banco:${comando}`]).toBe(`bash scripts/banco.sh ${comando}`);
  });

  it('o job banco do CI sobe o Supabase enxuto, roda os testes SQL e derruba, em até 10 minutos (ENG-121)', () => {
    const job = ci.split(/^ {2}banco:$/m)[1] ?? '';
    expect(job).toMatch(/timeout-minutes: 10\b/);
    expect(job).toContain('pnpm banco:subir');
    expect(job).toContain('pnpm banco:testar');
    expect(job).toContain('pnpm banco:derrubar');
  });
});
