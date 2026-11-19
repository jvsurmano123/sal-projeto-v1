import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { analisarBundle, importsEstaticos } from '../../scripts/verificar-bundle.mjs';

let dist: string;
const escrever = (nome: string, codigo: string) => writeFileSync(join(dist, 'assets', nome), codigo);

beforeEach(() => {
  dist = mkdtempSync(join(tmpdir(), 'bundle-'));
  mkdirSync(join(dist, 'assets'));
  writeFileSync(join(dist, 'index.html'), '<script type="module" crossorigin src="/assets/index-AAA.js"></script>');
});
afterEach(() => rmSync(dist, { recursive: true, force: true }));

describe('importsEstaticos', () => {
  it('pega import/export estáticos e ignora import() dinâmico', () => {
    const codigo = `import{a as b}from"./x-1.js";import"./y-2.js";export{c}from"./z-3.js";const l=()=>import("./lazy-4.js");`;
    expect(importsEstaticos(codigo).sort()).toEqual(['x-1.js', 'y-2.js', 'z-3.js']);
  });
});

describe('analisarBundle', () => {
  it('bundle com biblioteca pesada só por import() dinâmico: sem problemas', () => {
    escrever('index-AAA.js', 'import{a}from"./react-1.js";const p=()=>import("./lib-exceljs-9.js");');
    escrever('react-1.js', 'export const a=1;');
    escrever('lib-exceljs-9.js', 'x'.repeat(2000));
    const r = analisarBundle(dist);
    expect(r.problemas).toEqual([]);
    expect(r.grafo.sort()).toEqual(['index-AAA.js', 'react-1.js']);
  });

  it('acusa biblioteca pesada alcançada por import estático (mesmo indireto)', () => {
    escrever('index-AAA.js', 'import{a}from"./pastures-1.js";');
    escrever('pastures-1.js', 'import{y}from"./lib-leaflet-2.js";export const a=1;');
    escrever('lib-leaflet-2.js', 'export const y=1;');
    const r = analisarBundle(dist);
    expect(r.problemas.join()).toMatch(/lib-leaflet-2\.js está no bundle inicial/);
  });

  it('acusa entry acima do limite', () => {
    escrever('index-AAA.js', 'x'.repeat(3000));
    expect(analisarBundle(dist, { limiteEntryKB: 2 }).problemas.join()).toMatch(/limite 2 kB/);
  });
});

describe('bibliotecas pesadas fora do código inicial (fonte)', () => {
  const ler = (rel: string) => readFileSync(join(__dirname, '../..', rel), 'utf8');

  it('exportService (jsPDF/exceljs) só é importado dinamicamente pelo hook e não sai no barrel', () => {
    expect(ler('src/features/reports/hooks/useDistributionExport.ts')).not.toMatch(/^import .*exportService/m);
    expect(ler('src/features/reports/index.ts')).not.toMatch(/^export .*exportService/m);
  });

  it('rotas pesadas do App são React.lazy, e não vêm dos barrels', () => {
    const app = ler('src/App.tsx');
    for (const nome of ['ReportsPage', 'HerdPage', 'SettingsPage', 'PastureAnalyticsPage', 'PastureImportacaoPage']) {
      expect(app).toMatch(new RegExp(`const ${nome}\\s*=\\s*React\\.lazy`));
      expect(app).not.toMatch(new RegExp(`^import .*\\b${nome}\\b`, 'm'));
    }
  });

  it('páginas de pastos não importam o barrel (que arrasta mapa e gráficos)', () => {
    for (const f of ['Pastures', 'PastureCadastroPage', 'PastureImportacaoPage', 'PastureRetirosPage']) {
      expect(ler(`src/pages/${f}.tsx`)).not.toMatch(/from '@\/features\/pastures'/);
    }
  });
});
