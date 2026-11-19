/**
 * Issue #14: o consumo g/cab/dia e o desvio de ração ignoravam mortes e nascimentos na
 * reconstrução do rebanho (dia a dia, de hoje para trás). Teste da função única.
 * Datas no fuso de Brasília; o dia D conta o efetivo da ABERTURA do dia.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  diasAnimalNoPeriodo,
  efetivoPorDia,
  movimentosReversosDoLote,
  diasAnimalDoLote,
  type FontesDeMovimento,
  type LoteParaEfetivo,
} from '@/entities/lots/efetivoDoRebanho';

const tzOriginal = process.env.TZ;
beforeAll(() => { process.env.TZ = 'America/Sao_Paulo'; });
afterAll(() => {
  if (tzOriginal === undefined) delete process.env.TZ;
  else process.env.TZ = tzOriginal;
});

const dia = (d: string) => new Date(`${d}T00:00:00`); // meia-noite LOCAL
const fimDoDia = (d: string) => new Date(`${d}T23:59:59`);

/** Lote de hoje com `n` cabeças (já depois das baixas/entradas), criado bem antes. */
const lote = (n: number, extra: Partial<LoteParaEfetivo> = {}): LoteParaEfetivo => ({
  id: 'L1', animal_count: n, pasture_id: 'P1', created_at: '2026-01-01T12:00:00Z', ...extra,
});

describe('diasAnimalNoPeriodo: mortes', () => {
  it('cenário da issue: 100 cabeças, 10 mortes em 10/11 (hoje 90), 01 a 18/11 = 1.720 animal-dias e 283 g/cab/dia', () => {
    const fontes: FontesDeMovimento = { mortes: [{ lot_id: 'L1', quantity: 10, death_date: '2026-11-10' }] };
    const diasAnimal = diasAnimalNoPeriodo(lote(90), fontes, dia('2026-11-01'), fimDoDia('2026-11-18'));
    // 01..10/11 com 100 (10 x 100) + 11..18/11 com 90 (8 x 90)
    expect(diasAnimal).toBe(1720);
    expect(Math.round((486 * 1000) / diasAnimal)).toBe(283);
  });

  it('sem considerar a morte (comportamento antigo) daria 1.620 e 300 g — prova de que o teste pega o erro', () => {
    const diasAnimal = diasAnimalNoPeriodo(lote(90), {}, dia('2026-11-01'), fimDoDia('2026-11-18'));
    expect(diasAnimal).toBe(1620);
    expect(Math.round((486 * 1000) / diasAnimal)).toBe(300);
  });

  it('morte de OUTRO lote não mexe no efetivo deste', () => {
    const fontes: FontesDeMovimento = { mortes: [{ lot_id: 'OUTRO', quantity: 10, death_date: '2026-11-10' }] };
    expect(diasAnimalNoPeriodo(lote(90), fontes, dia('2026-11-01'), fimDoDia('2026-11-18'))).toBe(1620);
  });

  it('morte depois do fim do período também é desfeita (a reconstrução parte de hoje)', () => {
    // hoje 90, 10 mortes em 25/11; período 01-05/11 -> 100 cabeças nos 5 dias
    const fontes: FontesDeMovimento = { mortes: [{ lot_id: 'L1', quantity: 10, death_date: '2026-11-25' }] };
    expect(diasAnimalNoPeriodo(lote(90), fontes, dia('2026-11-01'), fimDoDia('2026-11-05'))).toBe(500);
  });

  it('duas mortes em dias diferentes formam dois degraus', () => {
    const fontes: FontesDeMovimento = {
      mortes: [
        { lot_id: 'L1', quantity: 4, death_date: '2026-11-03' },
        { lot_id: 'L1', quantity: 6, death_date: '2026-11-07' },
      ],
    };
    const dias = efetivoPorDia(lote(90), movimentosReversosDoLote(lote(90), fontes), dia('2026-11-01'), fimDoDia('2026-11-09'));
    expect(dias.map((d) => d.efetivo)).toEqual([100, 100, 100, 96, 96, 96, 96, 90, 90]);
  });
});

describe('diasAnimalNoPeriodo: nascimentos', () => {
  it('nascimento depois do início do período não infla os dias anteriores', () => {
    // 100 no início; 10 nasceram em 10/11 (hoje 110); período 01-18/11
    const fontes: FontesDeMovimento = { nascimentos: [{ lot_id: 'L1', quantity: 10, birth_date: '2026-11-10' }] };
    const dias = efetivoPorDia(lote(110), movimentosReversosDoLote(lote(110), fontes), dia('2026-11-01'), fimDoDia('2026-11-18'));
    expect(dias.slice(0, 10).every((d) => d.efetivo === 100)).toBe(true);
    expect(dias.slice(10).every((d) => d.efetivo === 110)).toBe(true);
    expect(diasAnimalNoPeriodo(lote(110), fontes, dia('2026-11-01'), fimDoDia('2026-11-18'))).toBe(10 * 100 + 8 * 110);
  });

  it('sem considerar o nascimento daria 110 em todos os dias (o erro antigo)', () => {
    expect(diasAnimalNoPeriodo(lote(110), {}, dia('2026-11-01'), fimDoDia('2026-11-18'))).toBe(18 * 110);
  });

  it('nascimento de outro lote ou sem lote não conta', () => {
    const fontes: FontesDeMovimento = {
      nascimentos: [
        { lot_id: 'OUTRO', quantity: 10, birth_date: '2026-11-10' },
        { lot_id: null, quantity: 10, birth_date: '2026-11-10' },
      ],
    };
    expect(diasAnimalNoPeriodo(lote(110), fontes, dia('2026-11-01'), fimDoDia('2026-11-18'))).toBe(18 * 110);
  });
});

describe('morte + nascimento + transferência juntos', () => {
  it('cada evento desfeito na data certa', () => {
    // Hoje 100 no pasto P1. Em 05/11 entraram 20 por transferência (origem P9), em 08/11 nasceram 5,
    // em 12/11 morreram 3. Efetivo de abertura: 01-05/11 = 100-20+3-5 = 78; 06-08/11 = 98... conferido abaixo.
    const fontes: FontesDeMovimento = {
      transfers: [{ pasture_origem_id: 'P9', quantidade_total: 20, destinos: [{ pasture_destino_id: 'P1', quantidade: 20 }], created_at: '2026-11-05T13:00:00Z' }],
      nascimentos: [{ lot_id: 'L1', quantity: 5, birth_date: '2026-11-08' }],
      mortes: [{ lot_id: 'L1', quantity: 3, death_date: '2026-11-12' }],
    };
    const l = lote(100);
    const dias = efetivoPorDia(l, movimentosReversosDoLote(l, fontes), dia('2026-11-04'), fimDoDia('2026-11-14'));
    // 04,05: antes de tudo = 100 + 3 - 5 - 20 = 78 ; 06,07,08: depois da transferência = 98 ;
    // 09..12: depois do nascimento = 103 ; 13,14: depois da morte = 100
    expect(dias.map((d) => d.efetivo)).toEqual([78, 78, 98, 98, 98, 103, 103, 103, 103, 100, 100]);
  });

  it('só transferências: mesmo resultado de antes (sem regressão)', () => {
    const fontes: FontesDeMovimento = {
      transfers: [
        { pasture_origem_id: 'P1', quantidade_total: 10, destinos: [{ pasture_destino_id: 'P2', quantidade: 10 }], created_at: '2026-11-10T15:00:00Z' },
      ],
    };
    // Hoje 90: saíram 10 em 10/11 -> 01..10/11 com 100, 11..18 com 90
    expect(diasAnimalNoPeriodo(lote(90), fontes, dia('2026-11-01'), fimDoDia('2026-11-18'))).toBe(1720);
  });
});

describe('lote arquivado e lote criado no meio do período', () => {
  it('lote arquivado com animais: contam até a data do arquivamento (morte antes dela também é desfeita)', () => {
    // 20 cabeças ao arquivar em 12/11 (animal_count = 0); 2 mortes em 05/11 (antes: 22 cabeças)
    const arquivado = lote(0, { arquivado_em: '2026-11-12T15:00:00Z', animais_ao_arquivar: 20 });
    const fontes: FontesDeMovimento = { mortes: [{ lot_id: 'L1', quantity: 2, death_date: '2026-11-05' }] };
    const dias = efetivoPorDia(arquivado, movimentosReversosDoLote(arquivado, fontes), dia('2026-11-03'), fimDoDia('2026-11-14'));
    expect(dias.map((d) => d.efetivo)).toEqual([22, 22, 22, 20, 20, 20, 20, 20, 20, 20, 0, 0]);
  });

  it('dia anterior à criação do lote não conta', () => {
    const novo = lote(50, { created_at: '2026-11-10T12:00:00-03:00' });
    const dias = efetivoPorDia(novo, [], dia('2026-11-08'), fimDoDia('2026-11-11'));
    expect(dias.map((d) => d.efetivo)).toEqual([50, 50]); // só 10 e 11/11
  });

  it('efetivo nunca é negativo (dado incoerente não gera animal-dia negativo)', () => {
    const fontes: FontesDeMovimento = { nascimentos: [{ lot_id: 'L1', quantity: 50, birth_date: '2026-11-10' }] };
    const dias = efetivoPorDia(lote(10), movimentosReversosDoLote(lote(10), fontes), dia('2026-11-01'), fimDoDia('2026-11-12'));
    expect(Math.min(...dias.map((d) => d.efetivo))).toBe(0);
  });

  it('quantidade inválida (0, negativa) em morte/nascimento é ignorada', () => {
    const fontes: FontesDeMovimento = {
      mortes: [{ lot_id: 'L1', quantity: 0, death_date: '2026-11-10' }, { lot_id: 'L1', quantity: -3, death_date: '2026-11-10' }],
    };
    expect(diasAnimalDoLote(lote(90), movimentosReversosDoLote(lote(90), fontes), dia('2026-11-01'), fimDoDia('2026-11-02'))).toBe(180);
  });
});
