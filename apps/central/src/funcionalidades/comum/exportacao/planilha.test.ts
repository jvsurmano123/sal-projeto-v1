import { describe, expect, it } from 'vitest';
import { nomeDeAbaUnico } from './planilha.ts';

const FIXAS = ['Resumo', 'Lançamentos', 'Desvios'];

function usadosComFixas(): Set<string> {
  return new Set(FIXAS.map((nome) => nome.toLocaleLowerCase('pt-BR')));
}

describe('D-844 · o nome da aba que o Excel aceita, como no app atual (exportService.ts)', () => {
  it('troca os caracteres que o Excel proíbe por espaço', () => {
    expect(nomeDeAbaUnico('Sede/Norte', usadosComFixas())).toBe('Sede Norte');
    expect(nomeDeAbaUnico('A:B', usadosComFixas())).toBe('A B');
    expect(nomeDeAbaUnico('Retiro [2] * teste?', usadosComFixas())).toBe('Retiro 2 teste');
    expect(nomeDeAbaUnico('Retiro\\Sul', usadosComFixas())).toBe('Retiro Sul');
  });

  it('não repete um nome já usado, nem quando só muda a caixa', () => {
    expect(nomeDeAbaUnico('Resumo', usadosComFixas())).toBe('Resumo (2)');
    const usados = usadosComFixas();
    expect(nomeDeAbaUnico('Sede', usados)).toBe('Sede');
    expect(nomeDeAbaUnico('sede', usados)).toBe('sede (2)');
    expect(nomeDeAbaUnico('SEDE', usados)).toBe('SEDE (3)');
  });

  it('corta em 31 caracteres e ainda diferencia os nomes que só mudam depois do corte', () => {
    const usados = usadosComFixas();
    const primeiro = 'Retiro do Córrego Grande da Fazenda Norte';
    const segundo = 'Retiro do Córrego Grande da Fazenda Sul';
    const a = nomeDeAbaUnico(primeiro, usados);
    const b = nomeDeAbaUnico(segundo, usados);
    expect(a).toHaveLength(31);
    expect(b.length).toBeLessThanOrEqual(31);
    expect(a).not.toBe(b);
    expect(b.endsWith(' (2)')).toBe(true);
  });

  it('sem nome, usa "Retiro"; e não deixa apóstrofo nas pontas', () => {
    expect(nomeDeAbaUnico('', usadosComFixas())).toBe('Retiro');
    expect(nomeDeAbaUnico("'Sede'", usadosComFixas())).toBe('Sede');
  });
});
