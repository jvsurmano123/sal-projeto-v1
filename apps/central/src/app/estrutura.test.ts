import { describe, expect, it } from 'vitest';

const arquivosDoSrc = Object.keys(import.meta.glob('/src/**/*', { query: '?raw', import: 'default' }));

const codigosDoApp = import.meta.glob<string>(['/src/app/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const PASTAS_PERMITIDAS = ['app', 'funcionalidades', 'plataforma'];

const pastaDeTopo = (caminho: string) => caminho.split('/').slice(2, -1)[0];

const importaPlataforma = (codigo: string) => /from\s+['"][^'"]*\/plataforma(\/|['"])/.test(codigo);

describe('ENG-013 · ADR 0010 seção 4 · pastas de apps/central/src', () => {
  it('há arquivos em src para conferir', () => {
    expect(arquivosDoSrc.length).toBeGreaterThan(0);
  });

  it('só existem as pastas app/, funcionalidades/ e plataforma/', () => {
    const pastas = [...new Set(arquivosDoSrc.map(pastaDeTopo).filter((pasta) => pasta !== undefined))];
    expect(pastas.filter((pasta) => !PASTAS_PERMITIDAS.includes(pasta))).toEqual([]);
  });

  it('o detector acha a pasta de topo de um arquivo e ignora arquivo solto em src', () => {
    expect(pastaDeTopo('/src/hooks/useAlgo.ts')).toBe('hooks');
    expect(pastaDeTopo('/src/funcionalidades/carteira/telas/Carteira.tsx')).toBe('funcionalidades');
    expect(pastaDeTopo('/src/main.tsx')).toBeUndefined();
  });
});

describe('ENG-214 · ADR 0010 · só as composições ligam adaptadores de plataforma/', () => {
  const COMPOSICOES = [
    '/src/app/composicao.ts',
    '/src/app/composicaoDeExemplo.ts',
    '/src/app/composicaoProducao.test.ts',
  ];

  it('nenhum arquivo de app/ além das composições importa plataforma/', () => {
    const importadores = Object.entries(codigosDoApp)
      .filter(([caminho, codigo]) => !COMPOSICOES.includes(caminho) && importaPlataforma(codigo))
      .map(([caminho]) => caminho);
    expect(importadores).toEqual([]);
  });

  it('o detector reconhece importação de plataforma/ e ignora outros caminhos', () => {
    expect(importaPlataforma("import { relogio } from '../plataforma/relogio';")).toBe(true);
    expect(importaPlataforma("import { x } from '../plataforma';")).toBe(true);
    expect(importaPlataforma("import { flags } from './flags';")).toBe(false);
  });
});
