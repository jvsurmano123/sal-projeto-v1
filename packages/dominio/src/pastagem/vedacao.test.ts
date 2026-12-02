import { describe, expect, it } from 'vitest';
import { diaDeTeste, vedacaoDeTeste } from '../testes/index.ts';
import { criarVedacao, estaVedadoNoDia, vedacaoNoDia } from './vedacao.ts';

describe('D-917 · D-331 · criarVedacao: pasto vedado entre a data de início e a de fim', () => {
  it('aceita a vedação de 01/12/2026 até 15/04/2027', () => {
    expect(criarVedacao({ inicio: diaDeTeste('2026-12-01'), fim: diaDeTeste('2027-04-15') })).toEqual({
      ok: true,
      valor: { inicio: '2026-12-01', fim: '2027-04-15' },
    });
  });

  it('aceita a vedação de um dia só, com início e fim no mesmo dia', () => {
    expect(criarVedacao({ inicio: diaDeTeste('2026-12-01'), fim: diaDeTeste('2026-12-01') }).ok).toBe(true);
  });

  it('recusa a vedação com o fim antes do início', () => {
    expect(criarVedacao({ inicio: diaDeTeste('2027-04-15'), fim: diaDeTeste('2026-12-01') })).toEqual({
      ok: false,
      erro: { codigo: 'vedacao_com_fim_antes_do_inicio', inicio: '2027-04-15', fim: '2026-12-01' },
    });
  });
});

describe('D-917 · estaVedadoNoDia: o pasto fica fora da conta do início até a data de fim, inclusive', () => {
  const VEDADO_ATE_15_DE_ABRIL = [vedacaoDeTeste('2026-12-01', '2027-04-15')];

  it.each([
    ['na véspera do início', '2026-11-30', false],
    ['no dia do início', '2026-12-01', true],
    ['no meio da vedação', '2027-01-20', true],
    ['no dia do fim', '2027-04-15', true],
    ['no dia seguinte ao fim', '2027-04-16', false],
  ])('%s (%s) o pasto vedado está fora da conta: %s', (_caso, dia, vedado) => {
    expect(estaVedadoNoDia(VEDADO_ATE_15_DE_ABRIL, diaDeTeste(dia))).toBe(vedado);
  });

  it('pasto sem vedação nunca está vedado', () => {
    expect(estaVedadoNoDia([], diaDeTeste('2027-01-20'))).toBe(false);
  });

  it('com várias vedações no histórico, basta uma cobrir o dia', () => {
    const historico = [vedacaoDeTeste('2025-12-01', '2026-03-31'), vedacaoDeTeste('2026-12-01', '2027-04-15')];

    expect(estaVedadoNoDia(historico, diaDeTeste('2027-02-01'))).toBe(true);
    expect(estaVedadoNoDia(historico, diaDeTeste('2026-08-01'))).toBe(false);
  });
});

describe('D-917 · vedacaoNoDia: a vedação que cobre o dia dá o "vedado até dd/mm" do pasto', () => {
  const historico = [vedacaoDeTeste('2025-12-01', '2026-03-31'), vedacaoDeTeste('2026-12-01', '2027-04-15')];

  it('no meio da vedação atual, devolve a vedação com o fim em 15/04/2027', () => {
    expect(vedacaoNoDia(historico, diaDeTeste('2027-02-01'))).toEqual({ inicio: '2026-12-01', fim: '2027-04-15' });
  });

  it('fora de qualquer vedação, não há vedação no dia', () => {
    expect(vedacaoNoDia(historico, diaDeTeste('2026-06-01'))).toBeUndefined();
  });
});
