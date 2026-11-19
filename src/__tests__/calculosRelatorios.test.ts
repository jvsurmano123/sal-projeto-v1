/**
 * Cálculos de Dashboard, Relatórios, Confinamento e Reposição
 * (itens 14, 20–25, 29, 30, 34 e 35 da revisão).
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { nomeDeAbaUnico } from '@/features/reports/services/exportService';
import { sacosDaEntrega, totalKgEntregue } from '@/features/reports/utils/sacos';
import {
  mergeConfinementRowsByPeriod,
  mergeReplacementRowsByPeriod,
  precoMedioPorAnimal,
  mediaPonderadaIgnorandoVazios,
} from '@/lib/aggregation';
import {
  calcularGraficosDashboard,
  mesesDoGrafico,
  resumoConsumo,
  sacosDaDistribuicao,
} from '@/features/dashboard/utils/calculosDashboard';
import { distribuicaoAEE, eficienciaDeArea } from '@/features/dashboard/utils/calculosPastagem';
import { PeriodoOcupadoError, ehViolacaoDeUnicidade, outroNoMesmoPeriodo } from '@/lib/registrosMensais';
import type { ConfinementData, ReplacementData } from '@/types';

afterEach(() => {
  vi.useRealTimers();
});

describe('nomeDeAbaUnico (Excel)', () => {
  it('troca / \\ ? * : [ ] e corta em 31 caracteres', () => {
    const usados = new Set<string>();
    const nome = nomeDeAbaUnico('Retiro 1/2 [Sede]: novo?*\\', usados);
    expect(nome).not.toMatch(/[\\/?*:[\]]/);
    expect(nome.length).toBeLessThanOrEqual(31);
    expect(nome.startsWith('RETIRO 1 2')).toBe(true);
  });

  it('não repete nome (nem nos 31 primeiros caracteres) nem as abas fixas', () => {
    const usados = new Set(['resumo executivo', 'logística', 'desvios', 'consumo bomba']);
    const longo = 'Retiro com um nome muito comprido mesmo';
    const a = nomeDeAbaUnico(longo, usados);
    const b = nomeDeAbaUnico(longo + ' II', usados);
    const c = nomeDeAbaUnico('Desvios', usados);
    const d = nomeDeAbaUnico('logística', usados);
    expect(new Set([a, b, c, d].map((n) => n.toLowerCase())).size).toBe(4);
    expect(c).toBe('DESVIOS (2)');
    expect(d).toBe('LOGÍSTICA (2)');
    for (const n of [a, b, c, d]) expect(n.length).toBeLessThanOrEqual(31);
  });

  it('nome vazio ou só com caracteres proibidos vira RETIRO', () => {
    expect(nomeDeAbaUnico('///', new Set())).toBe('RETIRO');
  });
});

describe('kg e sacos gravados', () => {
  it('soma os kg gravados, não sacos × peso atual do saco', () => {
    const regs = [
      { amount_delivered_kg: 50, cocho_bags_added: 2, reservoir_bags_added: 0 }, // saco de 25 kg na época
      { amount_delivered_kg: 30, cocho_bags_added: 1, reservoir_bags_added: undefined },
    ];
    expect(totalKgEntregue(regs)).toBe(80);
    expect(regs.reduce((s, r) => s + sacosDaEntrega(r, 30), 0)).toBe(3);
  });

  it('registro antigo sem sacos gravados estima pelo peso do saco', () => {
    expect(sacosDaEntrega({ amount_delivered_kg: 75, cocho_bags_added: undefined, reservoir_bags_added: undefined }, 25)).toBe(3);
    expect(sacosDaDistribuicao({ amount_delivered_kg: 100 }, 50)).toBe(2);
    expect(sacosDaDistribuicao({ amount_delivered_kg: 100, cocho_bags_added: 4 }, 50)).toBe(4);
  });
});

describe('média de GMD ignora campo vazio', () => {
  const linha = (p: Partial<ConfinementData>): ConfinementData =>
    ({ id: p.id ?? 'x', farm_id: 'f', retiro_id: p.retiro_id ?? 'r1', year: 2026, month: 10, num_animals: 100, ...p }) as ConfinementData;

  it('retiro sem GMD não entra como 0 na média do período', () => {
    const [m] = mergeConfinementRowsByPeriod([
      linha({ id: 'a', retiro_id: 'r1', num_animals: 100, gmd: 1.5 }),
      linha({ id: 'b', retiro_id: 'r2', num_animals: 300, gmd: null as unknown as number }),
    ]);
    expect(m.gmd).toBeCloseTo(1.5);
    expect(m.num_animals).toBe(400);
  });

  it('período sem nenhum GMD fica null (mostra "—"), não 0', () => {
    const [m] = mergeConfinementRowsByPeriod([linha({ gmd: undefined })]);
    expect(m.gmd).toBeNull();
  });

  it('mediaPonderadaIgnorandoVazios pondera só quem tem valor', () => {
    const itens = [{ v: 2, n: 1 }, { v: null, n: 10 }, { v: 4, n: 3 }];
    expect(mediaPonderadaIgnorandoVazios(itens, (i) => i.v, (i) => i.n)).toBeCloseTo((2 + 12) / 4);
  });
});

describe('preço da reposição: média ponderada', () => {
  const rep = (p: Partial<ReplacementData>): ReplacementData =>
    ({ id: 'x', farm_id: 'f', retiro_id: 'r', year: 2026, month: 10, num_animals: 0, ...p }) as ReplacementData;

  it('Σ(animais × peso × R$/kg) ÷ Σ animais, não peso médio × preço médio', () => {
    const linhas = [
      rep({ id: 'a', retiro_id: 'r1', num_animals: 10, avg_weight_kg: 200, price_per_kg: 10 }), // 20.000
      rep({ id: 'b', retiro_id: 'r2', num_animals: 30, avg_weight_kg: 400, price_per_kg: 12 }), // 144.000
    ];
    expect(precoMedioPorAnimal(linhas)).toBeCloseTo(164000 / 40);
    // produto das médias daria 350 × 11,5 = 4025 (errado)
    const [m] = mergeReplacementRowsByPeriod(linhas);
    expect(m.totalPrice).toBeCloseTo(164000);
    expect(m.pricePerHead).toBeCloseTo(4100);
  });

  it('peso/preço em branco (ou 0 de dados antigos) fica fora da média', () => {
    const linhas = [
      rep({ id: 'a', retiro_id: 'r1', num_animals: 10, avg_weight_kg: 300, price_per_kg: 10 }),
      rep({ id: 'b', retiro_id: 'r2', num_animals: 10, avg_weight_kg: 0, price_per_kg: 0 }),
    ];
    const [m] = mergeReplacementRowsByPeriod(linhas);
    expect(m.avg_weight_kg).toBe(300);
    expect(precoMedioPorAnimal(linhas)).toBe(3000);
  });
});

describe('Dashboard com relógio falso (datas locais, nunca além de hoje)', () => {
  const dados = {
    lots: [{ id: 'L', animal_count: 10, pasture_id: 'p1', supplement_id: 's1', created_at: '2025-01-01T00:00:00' }],
    supplements: [{ id: 's1', consumption_g_day: 100 }],
    transfers: [],
    distributions: [
      { id: 'd1', lot_id: 'L', amount_delivered_kg: 20, delivery_date: new Date(2026, 10, 3, 22, 30).toISOString() },
    ],
  };

  it('meses do gráfico em datas locais, mês corrente cortado em hoje', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 17, 22, 30)); // 17/11/2026 22:30 local (UTC já é dia 18 no Brasil)
    const meses = mesesDoGrafico();
    expect(meses).toHaveLength(12);
    expect(meses[0].inicio).toEqual(new Date(2025, 11, 1));
    const atual = meses[11];
    expect(atual.rotulo).toBe("Nov '26");
    expect(atual.fim.getDate()).toBe(17);
  });

  it('consumo não conta animal-dia de dia futuro', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 10, 12, 0));
    const r = resumoConsumo(dados, new Date(2026, 10, 1), new Date(2026, 10, 30, 23, 59, 59));
    expect(r.diasAnimal).toBe(100); // 10 animais × 10 dias (não × 30)
    expect(r.realizadoG).toBe(200);
    expect(r.metaG).toBe(100);
  });

  it('mês sem animal-dia não inventa meta de 250 g; distribuição por retiro só da janela', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 17, 12, 0));
    const g = calcularGraficosDashboard({
      ...dados,
      lots: [{ ...dados.lots[0], created_at: '2026-11-01T00:00:00' }],
      distributions: [
        ...dados.distributions.map((d) => ({ ...d, retiro_nome: 'Sede' })),
        // fora da janela de 12 meses: não entra no "no período"
        { id: 'velha', lot_id: 'L', amount_delivered_kg: 999, delivery_date: '2024-05-10T12:00:00', retiro_nome: 'Sede' },
      ],
    });
    expect(g.planVsActual[10]).toEqual({ month: "Out '26", meta: null, realizado: null });
    expect(g.planVsActual[11].meta).toBe(100);
    expect(g.retiroDistribution).toEqual([{ nome: 'Sede', kg: 20, fill: 'var(--chart-1)' }]);
    expect(g.consumption[11]).toMatchObject({ kg: 20 });
  });

  it('efetivo de cada mês é reconstruído pelas transferências, não o de hoje repetido', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 30, 12, 0));
    const g = calcularGraficosDashboard({
      lots: [{ id: 'L', animal_count: 30, pasture_id: 'p1', supplement_id: null, created_at: '2025-01-01T00:00:00' }],
      supplements: [],
      // 20 animais chegaram em 31/10 (o dia da transferência ainda conta o efetivo anterior)
      transfers: [{ pasture_origem_id: 'p9', quantidade_total: 20, destinos: [{ pasture_destino_id: 'p1', quantidade: 20 }], created_at: new Date(2026, 9, 31, 12, 0).toISOString() }],
      distributions: [],
    });
    expect(g.headcount[10].animais).toBe(10); // outubro
    expect(g.headcount[11].animais).toBe(30); // novembro
  });
});

describe('Dashboard: mortes e nascimentos entram na reconstrução do rebanho (issue #14)', () => {
  const lote90 = { id: 'L', animal_count: 90, pasture_id: 'p1', supplement_id: 's1', created_at: '2025-01-01T00:00:00' };
  const suplemento = { id: 's1', consumption_g_day: 300 };
  const entrega486 = { id: 'd1', lot_id: 'L', amount_delivered_kg: 486, delivery_date: new Date(2026, 10, 5, 10, 0).toISOString() };
  const morte10 = { lot_id: 'L', quantity: 10, death_date: '2026-11-10' };

  it('cenário da issue: 100 cabeças, 10 mortes em 10/11, 486 kg de 01 a 18/11 = 1.720 animal-dias e 283 g/cab/dia', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 18, 12, 0));
    const r = resumoConsumo(
      { lots: [lote90], supplements: [suplemento], transfers: [], distributions: [entrega486], mortes: [morte10] },
      new Date(2026, 10, 1), new Date(2026, 10, 18, 23, 59, 59),
    );
    expect(r.diasAnimal).toBe(1720);
    expect(r.realizadoG).toBe(283);
    // a meta usa os mesmos animal-dias: 300 g/cab/dia
    expect(r.metaG).toBe(300);
    expect(r.esperadoKg).toBeCloseTo((300 * 1720) / 1000);
  });

  it('sem as mortes (dado antigo) o resultado é o de antes: 1.620 e 300 g', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 18, 12, 0));
    const r = resumoConsumo(
      { lots: [lote90], supplements: [suplemento], transfers: [], distributions: [entrega486] },
      new Date(2026, 10, 1), new Date(2026, 10, 18, 23, 59, 59),
    );
    expect(r.diasAnimal).toBe(1620);
    expect(r.realizadoG).toBe(300);
  });

  it('nascimento no meio do período não infla os dias anteriores', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 18, 12, 0));
    const r = resumoConsumo(
      {
        lots: [{ ...lote90, animal_count: 110 }], supplements: [suplemento], transfers: [], distributions: [entrega486],
        nascimentos: [{ lot_id: 'L', quantity: 10, birth_date: '2026-11-10' }],
      },
      new Date(2026, 10, 1), new Date(2026, 10, 18, 23, 59, 59),
    );
    expect(r.diasAnimal).toBe(10 * 100 + 8 * 110);
  });

  it('efetivo por mês: a morte de novembro não rebaixa o efetivo de outubro', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 30, 12, 0));
    const g = calcularGraficosDashboard({
      lots: [lote90], supplements: [suplemento], transfers: [], distributions: [],
      mortes: [morte10],
    });
    expect(g.headcount[10].animais).toBe(100); // outubro
    expect(g.headcount[11].animais).toBe(Math.round((10 * 100 + 20 * 90) / 30)); // novembro: 93
  });

  it('Meta × Realizado do gráfico usa o mesmo animal-dia do card', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 18, 12, 0));
    const dadosComMorte = { lots: [lote90], supplements: [suplemento], transfers: [], distributions: [entrega486], mortes: [morte10] };
    const card = resumoConsumo(dadosComMorte, new Date(2026, 10, 1), new Date(2026, 10, 18, 23, 59, 59));
    const g = calcularGraficosDashboard(dadosComMorte);
    expect(g.planVsActual[11].realizado).toBe(card.realizadoG);
    expect(g.planVsActual[11].realizado).toBe(283);
  });
});

describe('Analytics de pastagens: AEE', () => {
  const pastos = [
    { total_area_ha: 100, effective_area_pct: 80 },
    { total_area_ha: 100, effective_area_pct: null }, // não informado
    { total_area_ha: 50, effective_area_pct: 25 },
    { total_area_ha: 10, effective_area_pct: 100 },
  ];

  it('AEE vazia fica fora e 25% cai só em uma faixa', () => {
    expect(distribuicaoAEE(pastos)).toEqual([
      { name: '0–25%', value: 0 },
      { name: '25–50%', value: 1 },
      { name: '50–75%', value: 0 },
      { name: '75–100%', value: 2 },
    ]);
  });

  it('eficiência de área só com os pastos que têm AEE', () => {
    const { totalArea, effectiveArea } = eficienciaDeArea(pastos);
    expect(totalArea).toBe(160);
    expect(effectiveArea).toBeCloseTo(80 + 12.5 + 10);
  });
});

describe('lançamento mensal: edição por id e período ocupado', () => {
  const existentes = [
    { id: 'a', retiro_id: 'r1', year: 2026, month: 10 },
    { id: 'b', retiro_id: 'r1', year: 2026, month: 11 },
  ];

  it('editar o próprio lançamento no mesmo período não é conflito', () => {
    expect(outroNoMesmoPeriodo({ id: 'a', retiro_id: 'r1', year: 2026, month: 10 }, existentes)).toBeUndefined();
  });

  it('mover a edição para um mês que já tem outro lançamento avisa', () => {
    expect(outroNoMesmoPeriodo({ id: 'a', retiro_id: 'r1', year: 2026, month: 11 }, existentes)?.id).toBe('b');
    expect(outroNoMesmoPeriodo({ retiro_id: 'r1', year: 2026, month: 11 }, existentes)?.id).toBe('b');
  });

  it('erro 23505 do banco vira mensagem clara', () => {
    expect(ehViolacaoDeUnicidade({ code: '23505' })).toBe(true);
    expect(ehViolacaoDeUnicidade({ code: '42501', message: 'permission denied' })).toBe(false);
    expect(new PeriodoOcupadoError('replacement', 3, 2026).message).toContain('reposição para este retiro em 03/2026');
  });
});
