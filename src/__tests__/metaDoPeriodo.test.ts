/**
 * Issue #16: a meta do PDF de auditoria usava o rebanho de HOJE e somava lote arquivado
 * ou criado depois. Regra: meta = Σ(g/cab/dia × animal-dias do período) ÷ 1000, com o rebanho
 * da época (mesma reconstrução do Dashboard).
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { metaDoPeriodo, metaKgNosDias } from '@/features/reports/utils/metaDoPeriodo';
import { semanasDoPeriodo } from '@/features/reports/utils/periodo';
import type { Lot, Supplement } from '@/types';

const tzOriginal = process.env.TZ;
beforeAll(() => { process.env.TZ = 'America/Sao_Paulo'; });
afterAll(() => {
  if (tzOriginal === undefined) delete process.env.TZ;
  else process.env.TZ = tzOriginal;
});

const supl = (g: number, id = 's1') => ({ id, consumption_g_day: g }) as Supplement;
const lote = (extra: Partial<Lot>) => ({ id: 'L1', name: 'Lote', animal_count: 100, pasture_id: 'p1', supplement_id: 's1', created_at: '2025-06-01T12:00:00Z', ...extra }) as Lot;

describe('metaDoPeriodo', () => {
  it('cenário da issue: janeiro com 200 cabeças a 80 g (hoje 100) = 496 kg, não 248', () => {
    // 100 cabeças saíram em 15/02 (transferência): em janeiro o lote tinha 200.
    const fontes = {
      transfers: [{ pasture_origem_id: 'p1', quantidade_total: 100, destinos: [{ pasture_destino_id: 'p2', quantidade: 100 }], created_at: '2026-02-15T15:00:00Z' }],
    };
    const { totalKg } = metaDoPeriodo({ lots: [lote({})], supplements: [supl(80)], fontes, inicio: '2026-01-01', fim: '2026-01-31' });
    expect(totalKg).toBeCloseTo(496);
    // 400 kg entregues: 81% da meta (e não 161% como no cálculo antigo)
    expect(Math.round((400 / totalKg) * 100)).toBe(81);
  });

  it('com mortes: usa o efetivo da época (as mortes voltam ao lote)', () => {
    const fontes = { mortes: [{ lot_id: 'L1', quantity: 10, death_date: '2026-11-10' }] };
    const { totalKg } = metaDoPeriodo({ lots: [lote({ animal_count: 90 })], supplements: [supl(300)], fontes, inicio: '2026-11-01', fim: '2026-11-18' });
    expect(totalKg).toBeCloseTo((300 * 1720) / 1000);
  });

  it('lote criado depois do fim do período não soma meta', () => {
    const { totalKg } = metaDoPeriodo({
      lots: [lote({ created_at: '2026-12-10T12:00:00Z' })], supplements: [supl(80)], fontes: {}, inicio: '2026-11-01', fim: '2026-11-30',
    });
    expect(totalKg).toBe(0);
  });

  it('lote arquivado antes do período não soma meta, mesmo com weekly_consumption_kg preenchido', () => {
    const arquivado = lote({
      animal_count: 0, arquivado_em: '2026-03-10T12:00:00Z', animais_ao_arquivar: 100, weekly_consumption_kg: 500, supplement_id: null,
    });
    const { totalKg } = metaDoPeriodo({ lots: [arquivado], supplements: [], fontes: {}, inicio: '2026-11-01', fim: '2026-11-30' });
    expect(totalKg).toBe(0);
  });

  it('lote arquivado DURANTE o período soma só até o arquivamento', () => {
    const arquivado = lote({ animal_count: 0, arquivado_em: '2026-11-10T15:00:00Z', animais_ao_arquivar: 100 });
    const { totalKg } = metaDoPeriodo({ lots: [arquivado], supplements: [supl(100)], fontes: {}, inicio: '2026-11-01', fim: '2026-11-30' });
    expect(totalKg).toBeCloseTo((100 * 100 * 10) / 1000); // 10 dias (01 a 10/11) x 100 cab x 100 g
  });

  it('consumo semanal fixo (legado) vale por dia com animais, sem escalar pelo rebanho de hoje', () => {
    const fixo = lote({ supplement_id: null, weekly_consumption_kg: 70, animal_count: 7 });
    const { totalKg } = metaDoPeriodo({ lots: [fixo], supplements: [], fontes: {}, inicio: '2026-11-01', fim: '2026-11-14' });
    expect(totalKg).toBeCloseTo(140); // 70 kg/semana x 2 semanas
  });

  it('lote sem suplemento e sem consumo semanal não tem meta', () => {
    const { totalKg } = metaDoPeriodo({ lots: [lote({ supplement_id: null })], supplements: [], fontes: {}, inicio: '2026-11-01', fim: '2026-11-30' });
    expect(totalKg).toBe(0);
  });

  it('a soma das semanas é igual ao total do período', () => {
    const fontes = {
      mortes: [{ lot_id: 'L1', quantity: 10, death_date: '2026-11-10' }],
      nascimentos: [{ lot_id: 'L1', quantity: 5, birth_date: '2026-11-20' }],
    };
    const meta = metaDoPeriodo({ lots: [lote({ animal_count: 95 })], supplements: [supl(120)], fontes, inicio: '2026-11-01', fim: '2026-11-30' });
    const semanas = semanasDoPeriodo('2026-11-01', '2026-11-30');
    const somaSemanas = semanas.reduce((s, sem) => s + metaKgNosDias(meta.porDia, sem.inicio, sem.fim), 0);
    expect(somaSemanas).toBeCloseTo(meta.totalKg);
  });
});
