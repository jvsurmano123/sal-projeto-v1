/**
 * Período dos relatórios: a entrega é gravada em `timestamptz` (UTC), mas o
 * dia do relatório é o dia LOCAL da fazenda (America/Sao_Paulo, UTC-3).
 * Issue #13: filtrar pelo dia UTC perdia a última noite do período e contava a
 * noite do dia anterior; a tela, os totais e o PDF discordavam entre si.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  limitesDoPeriodoLocal,
  entregaNoPeriodo,
  semanasDoPeriodo,
  kgPorSemana,
} from '@/features/reports/utils/periodo';

const tzOriginal = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'America/Sao_Paulo';
});
afterAll(() => {
  if (tzOriginal === undefined) delete process.env.TZ;
  else process.env.TZ = tzOriginal;
});

// Entrega A: 31/10 22:30 local. Entrega B: 30/11 22:00 local.
const A = '2026-11-01T01:30:00+00:00';
const B = '2026-12-01T01:00:00+00:00';

describe('limitesDoPeriodoLocal', () => {
  it('converte o período (dias locais) em instantes: início 00:00 local, fim exclusivo no dia seguinte', () => {
    expect(limitesDoPeriodoLocal('2026-11-01', '2026-11-30')).toEqual({
      de: '2026-11-01T03:00:00.000Z',
      ate: '2026-12-01T03:00:00.000Z',
    });
  });

  it('o intervalo cobre a entrega B (30/11 22h) e deixa a A (31/10 22h30) de fora', () => {
    const { de, ate } = limitesDoPeriodoLocal('2026-11-01', '2026-11-30');
    const dentro = (ts: string) => new Date(ts) >= new Date(de) && new Date(ts) < new Date(ate);
    expect(dentro(B)).toBe(true);
    expect(dentro(A)).toBe(false);
  });
});

describe('entregaNoPeriodo (dia local, nunca o dia UTC)', () => {
  it.each([
    ['A: 31/10 22h30 local (já é 01/11 em UTC) fica FORA de novembro', A, false],
    ['B: 30/11 22h local (já é 01/12 em UTC) fica DENTRO de novembro', B, true],
    ['01/11 00h05 local entra', '2026-11-01T03:05:00+00:00', true],
    ['30/11 23h59 local entra', '2026-12-01T02:59:00+00:00', true],
    ['01/12 00h00 local sai', '2026-12-01T03:00:00+00:00', false],
    ['31/10 23h59 local sai', '2026-11-01T02:59:00+00:00', false],
  ])('%s', (_nome, ts, esperado) => {
    expect(entregaNoPeriodo(ts, '2026-11-01', '2026-11-30')).toBe(esperado);
  });

  it('data pura (AAAA-MM-DD) vale como o próprio dia', () => {
    expect(entregaNoPeriodo('2026-11-30', '2026-11-01', '2026-11-30')).toBe(true);
    expect(entregaNoPeriodo('2026-12-01', '2026-11-01', '2026-11-30')).toBe(false);
  });

  it('valor inválido ou vazio fica fora', () => {
    expect(entregaNoPeriodo('lixo', '2026-11-01', '2026-11-30')).toBe(false);
    expect(entregaNoPeriodo('', '2026-11-01', '2026-11-30')).toBe(false);
  });
});

describe('semanasDoPeriodo', () => {
  it('divide em blocos de 7 dias, o último pode ser menor', () => {
    expect(semanasDoPeriodo('2026-11-01', '2026-11-30')).toEqual([
      { inicio: '2026-11-01', fim: '2026-11-07', dias: 7 },
      { inicio: '2026-11-08', fim: '2026-11-14', dias: 7 },
      { inicio: '2026-11-15', fim: '2026-11-21', dias: 7 },
      { inicio: '2026-11-22', fim: '2026-11-28', dias: 7 },
      { inicio: '2026-11-29', fim: '2026-11-30', dias: 2 },
    ]);
  });

  it('atravessa virada de mês e ano', () => {
    const s = semanasDoPeriodo('2026-12-29', '2027-01-04');
    expect(s).toEqual([{ inicio: '2026-12-29', fim: '2027-01-04', dias: 7 }]);
  });

  it('um dia só', () => {
    expect(semanasDoPeriodo('2026-11-05', '2026-11-05')).toEqual([{ inicio: '2026-11-05', fim: '2026-11-05', dias: 1 }]);
  });
});

describe('kgPorSemana: as barras do PDF fecham com o total', () => {
  it('a soma das semanas é igual ao total dos mesmos registros (inclui a noite do último dia)', () => {
    const registros = [
      { delivery_date: B, amount_delivered_kg: 40 }, // 30/11 22h -> última semana
      { delivery_date: '2026-11-03T12:00:00+00:00', amount_delivered_kg: 100 },
      { delivery_date: '2026-11-08T02:30:00+00:00', amount_delivered_kg: 25 }, // 07/11 23h30 local -> semana 1
      { delivery_date: '2026-11-08T03:30:00+00:00', amount_delivered_kg: 10 }, // 08/11 00h30 local -> semana 2
    ];
    const semanas = semanasDoPeriodo('2026-11-01', '2026-11-30');
    const kg = kgPorSemana(registros, semanas);
    expect(kg).toEqual([125, 10, 0, 0, 40]);
    expect(kg.reduce((a, b) => a + b, 0)).toBe(175);
  });

  it('registro fora do período não entra em nenhuma semana', () => {
    const semanas = semanasDoPeriodo('2026-11-01', '2026-11-30');
    expect(kgPorSemana([{ delivery_date: A, amount_delivered_kg: 99 }], semanas)).toEqual([0, 0, 0, 0, 0]);
  });
});
