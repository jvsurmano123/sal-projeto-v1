import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { LIMITE_INICIAL_KB, entradasDoIndex, grafoInicial, medirInicial } from '../../scripts/verificar-tamanho.mjs';

const raiz = resolve(__dirname, '../..');
const script = join(raiz, 'scripts/verificar-tamanho.mjs');

let dist: string;

const escrever = (nome: string, conteudo: string | Buffer) => writeFileSync(join(dist, 'assets', nome), conteudo);
const semIndex = () => rmSync(join(dist, 'index.html'));
const rodarCli = () => spawnSync(process.execPath, [script, dist], { encoding: 'utf8' });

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
    const entradas = entradasDoIndex(dist) ?? [];
    expect(grafoInicial(dist, entradas).sort()).toEqual(['index-AAA.js', 'react-1.js']);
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

  it('não passa em silêncio quando o build não gerou o index.html', () => {
    semIndex();
    expect(entradasDoIndex(dist)).toBeNull();
    expect(medirInicial(dist).problemas.join()).toMatch(/não existe .*index\.html/);
  });

  it('não passa em silêncio quando o index.html não tem script do bundle', () => {
    writeFileSync(join(dist, 'index.html'), '<!doctype html><div id="raiz"></div>');
    expect(entradasDoIndex(dist)).toEqual([]);
    expect(medirInicial(dist).problemas.join()).toMatch(/não tem <script/);
  });

  it('não passa em silêncio quando o bundle cita um chunk que não existe', () => {
    escrever('index-AAA.js', 'import"./sumiu-1.js";');
    expect(medirInicial(dist).problemas.join()).toMatch(/não existe em .*sumiu-1\.js/);
  });

  it('a CLI sai 1 sem index.html e sai 0 com o bundle dentro do limite', () => {
    semIndex();
    const semIndice = rodarCli();
    expect(semIndice.status).toBe(1);
    expect(semIndice.stderr).toContain('ERRO:');

    writeFileSync(join(dist, 'index.html'), '<script type="module" src="/assets/index-AAA.js"></script>');
    escrever('index-AAA.js', 'export const a=1;');
    const dentro = rodarCli();
    expect(dentro.status).toBe(0);
    expect(dentro.stdout).toContain('ok: JS inicial dentro do orçamento');
  });

  it('o limite do CI é 250 KB e o script está no package.json', () => {
    const pacote = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(LIMITE_INICIAL_KB).toBe(250);
    expect(pacote.scripts['verificar:tamanho']).toBe('node scripts/verificar-tamanho.mjs');
  });
});
