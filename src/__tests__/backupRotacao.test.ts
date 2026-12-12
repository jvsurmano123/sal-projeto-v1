import { afterEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DIARIAS, MENSAIS, ehNomeDeCopia, escolherCopias, rotacionarPasta } from '../../scripts/backup/rotacionar-backups.mjs';

function diasSeguidos(ultimo: string, quantidade: number) {
  const fim = new Date(`${ultimo}T00:00:00Z`);
  return Array.from({ length: quantidade }, (_, indice) =>
    new Date(fim.getTime() - indice * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
}

const pastas: string[] = [];
afterEach(() => {
  pastas.splice(0).forEach((pasta) => rmSync(pasta, { recursive: true, force: true }));
});

describe('D-1005 · D-1034 · a rotação dos backups na VPS', () => {
  it('a regra é 30 diárias e 12 mensais', () => {
    expect(DIARIAS).toBe(30);
    expect(MENSAIS).toBe(12);
  });

  it('com dois anos de cópias diárias, mantém exatamente as 30 mais recentes e a primeira de cada um dos 12 últimos meses', () => {
    const nomes = diasSeguidos('2026-12-12', 730);
    const escolha = escolherCopias([...nomes].reverse());

    expect(escolha.diarias).toHaveLength(30);
    expect(escolha.diarias).toEqual(diasSeguidos('2026-12-12', 30));
    expect(escolha.mensais).toHaveLength(12);
    expect(escolha.mensais).toEqual([
      '2026-12-01',
      '2026-11-01',
      '2026-10-01',
      '2026-09-01',
      '2026-08-01',
      '2026-07-01',
      '2026-06-01',
      '2026-05-01',
      '2026-04-01',
      '2026-03-01',
      '2026-02-01',
      '2026-01-01',
    ]);
    expect(escolha.manter).toHaveLength(30 + 11);
    expect(escolha.apagar).toHaveLength(730 - 41);
    expect(escolha.apagar).not.toContain('2026-12-01');
    expect(escolha.apagar).toContain('2025-12-01');
    expect(new Set([...escolha.manter, ...escolha.apagar]).size).toBe(730);
  });

  it('em mês com falha de cópia, a mensal é a primeira cópia que existe no mês', () => {
    const nomes = ['2026-03-04', '2026-03-20', '2026-02-27'];
    expect(escolherCopias(nomes, { diarias: 0 }).mensais).toEqual(['2026-03-04', '2026-02-27']);
  });

  it('a mensal prefere a primeira cópia com o Storage completo do mês', () => {
    const nomes = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-02-01', '2026-02-05'];
    expect(escolherCopias(nomes, { diarias: 0, completas: ['2026-03-02'] }).mensais).toEqual(['2026-03-02', '2026-02-01']);
    expect(escolherCopias(nomes, { diarias: 0, completas: ['2026-03-01', '2026-03-02'] }).mensais).toEqual([
      '2026-03-01',
      '2026-02-01',
    ]);
  });

  it('com menos cópias que a regra, não apaga nada', () => {
    const nomes = diasSeguidos('2026-12-12', 20);
    const escolha = escolherCopias(nomes);
    expect(escolha.apagar).toEqual([]);
    expect(escolha.manter).toHaveLength(20);
  });

  it('nunca apaga o que não é uma cópia datada válida', () => {
    const nomes = ['2026-12-12', '2026-02-30', 'lixo', '.2026-12-11.novo', '2026-13-01', 'entrada'];
    const escolha = escolherCopias(nomes);
    expect(escolha.ignoradas).toEqual(['2026-02-30', 'lixo', '.2026-12-11.novo', '2026-13-01', 'entrada']);
    expect(escolha.apagar).toEqual([]);
    expect(ehNomeDeCopia('2028-02-29')).toBe(true);
    expect(ehNomeDeCopia('2027-02-29')).toBe(false);
  });

  it('na pasta, só apaga com --apagar e só as pastas fora da regra', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'rotacao-'));
    pastas.push(pasta);
    const nomes = diasSeguidos('2026-12-12', 400);
    nomes.forEach((nome) => {
      mkdirSync(join(pasta, nome));
      writeFileSync(join(pasta, nome, 'banco.dump.age'), 'cifrado');
    });
    writeFileSync(join(pasta, '2026-11-02', 'STORAGE_COMPLETO'), '');
    mkdirSync(join(pasta, 'outra-coisa'));
    writeFileSync(join(pasta, '2020-01-01'), 'arquivo solto, não é pasta');

    const simulada = rotacionarPasta(pasta);
    expect(readdirSync(pasta)).toHaveLength(402);
    expect(simulada.apagar.length).toBeGreaterThan(0);

    const feita = rotacionarPasta(pasta, { apagar: true });
    const restantes = readdirSync(pasta).sort();
    expect(restantes).toEqual(['2020-01-01', ...feita.manter.slice().sort(), 'outra-coisa'].sort());
    expect(feita.diarias).toHaveLength(30);
    expect(feita.mensais).toHaveLength(12);
    expect(feita.mensais).toContain('2026-11-02');
    expect(feita.mensais).not.toContain('2026-11-01');
  });
});
