import { describe, expect, it } from 'vitest';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import { instanteDeTeste } from '../testes/index.ts';
import { diaNaFazenda, hojeDoLancamento } from './hojeDoLancamento.ts';

const AGORA = instanteDeTeste('2026-12-03T10:00:00.000Z');

describe('D-216 · o dia do lançamento vem do fuso da fazenda', () => {
  it('converte o instante para o dia da fazenda', () => {
    expect(diaNaFazenda(instanteDeTeste('2026-12-03T02:00:00.000Z'), 'America/Cuiaba')).toBe('2026-12-02');
  });

  it('recusa um fuso que não existe', () => {
    expect(() => diaNaFazenda(AGORA, 'America/Inexistente')).toThrow(ErroInterno);
  });

  it('usa o dia do registro quando o registro já aconteceu', () => {
    expect(hojeDoLancamento('2026-12-01T12:00:00.000Z', AGORA, 'America/Cuiaba')).toBe('2026-12-01');
  });

  it('não deixa um registro no futuro empurrar o dia do lançamento', () => {
    expect(hojeDoLancamento('2026-12-05T12:00:00.000Z', AGORA, 'America/Cuiaba')).toBe('2026-12-03');
  });
});
