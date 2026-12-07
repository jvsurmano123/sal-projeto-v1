import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { LIMITE_INICIAL_KB, grafoInicial, medirInicial } from '../../scripts/verificar-tamanho.mjs';

let dist: string;

const escrever = (nome: string, conteudo: string | Buffer) => writeFileSync(join(dist, 'assets', nome), conteudo);

beforeEach(() => {
  dist = mkdtempSync(join(tmpdir(), 'tamanho-'));
  mkdirSync(join(dist, 'assets'));
  writeFileSync(join(dist, 'index.html'), '<script type="module" crossorigin src="/assets/index-AAA.js"></script>');
});

afterEach(() => rmSync(dist, { recursive: true, force: true }));

describe('D-743 · ENG-185 · JS inicial da Central dentro de 250 KB comprimido', () => {
  it('soma o grafo inicial pelos imports estáticos e deixa de fora o import() dinâmico', () => {
    escrever('index-AAA.js', 'import"./react-1.js";const mapa=()=>import("./lib-mapa.js");');
    escrever('react-1.js', 'export const a=1;');
    escrever('lib-mapa.js', 'x'.repeat(1000));
    expect(grafoInicial(dist).sort()).toEqual(['index-AAA.js', 'react-1.js']);
  });

  it('passa quando o JS inicial comprimido cabe no limite', () => {
    escrever('index-AAA.js', 'export const a=1;');
    const resultado = medirInicial(dist);
    expect(resultado.kb).toBeLessThan(LIMITE_INICIAL_KB);
    expect(resultado.problemas).toEqual([]);
  });

  it('falha quando o JS inicial comprimido passa de 250 KB, dizendo o medido e o limite', () => {
    escrever('index-AAA.js', randomBytes(400 * 1024));
    const resultado = medirInicial(dist);
    expect(resultado.kb).toBeGreaterThan(LIMITE_INICIAL_KB);
    expect(resultado.problemas.join()).toMatch(/limite 250 KB/);
  });

  it('o limite do CI é 250 KB e o script está no package.json', () => {
    const pacote = JSON.parse(readFileSync(resolve(__dirname, '../../package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(LIMITE_INICIAL_KB).toBe(250);
    expect(pacote.scripts['verificar:tamanho']).toBe('node scripts/verificar-tamanho.mjs');
  });
});
