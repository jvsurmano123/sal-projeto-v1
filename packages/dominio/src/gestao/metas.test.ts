import { describe, expect, it } from 'vitest';
import {
  faixasDaLogica,
  realizadoMensal,
  semaforoDaMeta,
  sugestaoDaMeta,
  numeroDaMeta,
  LOGICA_MAIOR_E_MELHOR,
  LOGICA_MENOR_E_MELHOR,
  LOGICA_PERTO_E_MELHOR,
} from './metas.ts';

const FAIXAS_MAIOR = faixasDaLogica(LOGICA_MAIOR_E_MELHOR);
const FAIXAS_MENOR = faixasDaLogica(LOGICA_MENOR_E_MELHOR);
const FAIXAS_PERTO = faixasDaLogica(LOGICA_PERTO_E_MELHOR);

describe('T-242 · realizado mês a mês e no acumulado (D-152)', () => {
  it('mantém null nos meses sem dado e acumula pela média dos meses com base', () => {
    expect(realizadoMensal([0.6, null, 0.4, null, 0.5])).toEqual({
      serie: [0.6, null, 0.4, null, 0.5],
      temBase: true,
      acumulado: 0.5,
    });
  });

  it('sem nenhum mês com base não inventa zero: acumulado é null', () => {
    expect(realizadoMensal([null, null, null])).toEqual({
      serie: [null, null, null],
      temBase: false,
      acumulado: null,
    });
  });

  it('a lista vazia também fica sem base', () => {
    expect(realizadoMensal([])).toEqual({ serie: [], temBase: false, acumulado: null });
  });
});

describe('T-242 · semáforo com faixas por indicador (D-154)', () => {
  it('GMD: maior é melhor, na meta a partir de 100%', () => {
    expect(semaforoDaMeta({ realizado: 105, meta: 100, faixas: FAIXAS_MAIOR, logica: LOGICA_MAIOR_E_MELHOR })).toEqual({
      estado: 'ok',
      palavra: 'Na meta',
    });
    expect(semaforoDaMeta({ realizado: 85, meta: 100, faixas: FAIXAS_MAIOR, logica: LOGICA_MAIOR_E_MELHOR })).toEqual({
      estado: 'warning',
      palavra: 'Atenção',
    });
    expect(semaforoDaMeta({ realizado: 79, meta: 100, faixas: FAIXAS_MAIOR, logica: LOGICA_MAIOR_E_MELHOR })).toEqual({
      estado: 'danger',
      palavra: 'Crítico',
    });
  });

  it('mortalidade: menor é melhor, e as faixas 100/150 viram o teto do aceitável', () => {
    expect(semaforoDaMeta({ realizado: 1, meta: 2, faixas: FAIXAS_MENOR, logica: LOGICA_MENOR_E_MELHOR })).toEqual({
      estado: 'ok',
      palavra: 'Na meta',
    });
    expect(semaforoDaMeta({ realizado: 2.4, meta: 2, faixas: FAIXAS_MENOR, logica: LOGICA_MENOR_E_MELHOR })).toEqual({
      estado: 'warning',
      palavra: 'Atenção',
    });
    expect(semaforoDaMeta({ realizado: 3.1, meta: 2, faixas: FAIXAS_MENOR, logica: LOGICA_MENOR_E_MELHOR })).toEqual({
      estado: 'danger',
      palavra: 'Crítico',
    });
  });

  it('mortalidade zerada é o melhor resultado possível', () => {
    expect(semaforoDaMeta({ realizado: 0, meta: 2, faixas: FAIXAS_MENOR, logica: LOGICA_MENOR_E_MELHOR })).toEqual({
      estado: 'ok',
      palavra: 'Na meta',
    });
  });

  it('perto é melhor: a distância vem das faixas 90/75, ou seja 10% e 25%', () => {
    const perto = (realizado: number) =>
      semaforoDaMeta({ realizado, meta: 100, faixas: FAIXAS_PERTO, logica: LOGICA_PERTO_E_MELHOR });
    expect(perto(110).estado).toBe('ok');
    expect(perto(90).estado).toBe('ok');
    expect(perto(120).estado).toBe('warning');
    expect(perto(80).estado).toBe('warning');
    expect(perto(126).estado).toBe('danger');
    expect(perto(74).estado).toBe('danger');
  });

  it('sem realizado ou sem meta positiva o semáforo é estimado, nunca zero', () => {
    expect(semaforoDaMeta({ realizado: null, meta: 100, faixas: FAIXAS_MAIOR, logica: LOGICA_MAIOR_E_MELHOR })).toEqual(
      { estado: 'estimated', palavra: 'Sem base para o semáforo' },
    );
    expect(semaforoDaMeta({ realizado: 80, meta: 0, faixas: FAIXAS_MAIOR, logica: LOGICA_MAIOR_E_MELHOR })).toEqual({
      estado: 'estimated',
      palavra: 'Sem base para o semáforo',
    });
  });

  it('as faixas padrão da diretoria são 100/80, 100/150 e 90/75 por lógica', () => {
    expect(FAIXAS_MAIOR).toEqual({ ok: 100, atencao: 80 });
    expect(FAIXAS_MENOR).toEqual({ ok: 100, atencao: 150 });
    expect(FAIXAS_PERTO).toEqual({ ok: 90, atencao: 75 });
  });
});

describe('T-242 · sugestão da meta a partir do histórico (D-153)', () => {
  it('usa a média do histórico quando há histórico', () => {
    expect(sugestaoDaMeta({ historico: [0.4, 0.5, null, 0.6], referenciaMaxima: 9 })).toBeCloseTo(0.5);
  });

  it('sem histórico cai na referência Máxima', () => {
    expect(sugestaoDaMeta({ historico: [null, null], referenciaMaxima: 2.5 })).toBe(2.5);
  });

  it('sem histórico e sem referência não inventa número', () => {
    expect(sugestaoDaMeta({ historico: [], referenciaMaxima: null })).toBeNull();
  });
});

describe('T-242 · o texto da meta em pt-BR vira número (D-153)', () => {
  it('aceita vírgula decimal, ponto de milhar e número inteiro', () => {
    expect(numeroDaMeta('1,05')).toBe(1.05);
    expect(numeroDaMeta('0.48')).toBe(0.48);
    expect(numeroDaMeta('1.234,5')).toBe(1234.5);
    expect(numeroDaMeta('26')).toBe(26);
  });

  it('texto sem número (R$, %, @, ±) não inventa valor', () => {
    expect(numeroDaMeta('R$ 36,00')).toBeNull();
    expect(numeroDaMeta('±10%')).toBeNull();
    expect(numeroDaMeta('10,5 @')).toBeNull();
  });
});
