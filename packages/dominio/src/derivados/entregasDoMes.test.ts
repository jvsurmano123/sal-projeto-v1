import { describe, expect, it } from 'vitest';
import { diaDeTeste } from '../testes/index.ts';
import { entregasDoMes, type FazendaParaEntregasDoMes } from './index.ts';

function fazenda(parcial: Partial<FazendaParaEntregasDoMes> = {}): FazendaParaEntregasDoMes {
  return {
    fazendaId: 'f1',
    prazos: { relatorioDias: 7, fechamentoDia: 10, panDia: 15 },
    inicioDoContrato: diaDeTeste('2026-01-01'),
    visitas: [],
    fechamentos: [],
    pans: [],
    ...parcial,
  };
}

function visita(id: string, dia: string, entregueEm: string | null) {
  return {
    visitaId: id,
    consultorId: 'renata',
    dia: diaDeTeste(dia),
    entregueEm: entregueEm === null ? null : diaDeTeste(entregueEm),
  };
}

function resumo(hoje: string, parcial: Partial<FazendaParaEntregasDoMes>) {
  return entregasDoMes({ fazendas: [fazenda(parcial)], hoje: diaDeTeste(hoje) }).map(
    ({ tipo, prazo, prevista, vencida, emDia, aVencer, consultorId }) => ({
      tipo,
      prazo,
      prevista,
      vencida,
      emDia,
      aVencer,
      consultorId,
    }),
  );
}

describe('D-1040 · entregas do mês: prevista, em dia e a vencer, pelos prazos do padrão de alertas', () => {
  it('relatório: prevista quando o prazo de 7 dias cai no mês; em dia se entregue até o prazo', () => {
    const lidas = resumo('2026-12-20', {
      visitas: [
        visita('v1', '2026-12-01', '2026-12-08'),
        visita('v2', '2026-12-02', '2026-12-10'),
        visita('v3', '2026-11-20', null),
        visita('v4', '2026-11-10', '2026-11-12'),
      ],
      fechamentos: [{ mes: '2026-11', entregueEm: diaDeTeste('2026-12-09') }],
    });
    const relatorios = lidas.filter(({ tipo }) => tipo === 'relatorio');
    expect(relatorios).toEqual([
      {
        tipo: 'relatorio',
        prazo: '2026-12-08',
        prevista: true,
        vencida: true,
        emDia: true,
        aVencer: false,
        consultorId: 'renata',
      },
      {
        tipo: 'relatorio',
        prazo: '2026-12-09',
        prevista: true,
        vencida: true,
        emDia: false,
        aVencer: false,
        consultorId: 'renata',
      },
    ]);
    expect(lidas).toContainEqual({
      tipo: 'fechamento',
      prazo: '2026-12-10',
      prevista: true,
      vencida: true,
      emDia: true,
      aVencer: false,
      consultorId: null,
    });
  });

  it('a vencer: prazo nos próximos 7 dias e ainda não entregue, mesmo que caia no mês seguinte', () => {
    const lidas = resumo('2026-12-28', {
      visitas: [visita('v1', '2026-12-27', null), visita('v2', '2026-12-30', null)],
    });
    expect(lidas.filter(({ aVencer }) => aVencer).map(({ prazo }) => prazo)).toEqual(['2027-01-03']);
    expect(lidas.find(({ prazo }) => prazo === '2027-01-03')?.prevista).toBe(false);
  });

  it('fechamento atrasado conta como previsto e não em dia; PAN de janeiro entra só em janeiro', () => {
    const janeiro = resumo('2027-01-20', {
      fechamentos: [{ mes: '2026-12', entregueEm: diaDeTeste('2027-01-12') }],
      pans: [{ ano: 2027, entregueEm: diaDeTeste('2027-01-15') }],
    });
    expect(janeiro).toContainEqual(expect.objectContaining({ tipo: 'fechamento', prevista: true, emDia: false }));
    expect(janeiro).toContainEqual(expect.objectContaining({ tipo: 'pan', prazo: '2027-01-15', emDia: true }));
    expect(resumo('2026-12-20', {}).some(({ tipo }) => tipo === 'pan')).toBe(false);
  });

  it('sem contrato vigente só o relatório da visita conta; contrato novo não cobra fechamento de antes do início', () => {
    expect(resumo('2026-12-20', { inicioDoContrato: null, visitas: [] })).toEqual([]);
    const novo = resumo('2026-12-20', { inicioDoContrato: diaDeTeste('2026-12-05') });
    expect(novo.some(({ tipo }) => tipo === 'fechamento')).toBe(false);
  });

  it('vencida: só a prevista cujo prazo já passou; o prazo de hoje ainda não venceu', () => {
    const lidas = resumo('2026-12-10', {
      visitas: [visita('v1', '2026-12-02', null), visita('v2', '2026-12-03', null), visita('v3', '2026-12-05', null)],
    });
    expect(lidas.filter(({ tipo }) => tipo === 'relatorio').map(({ prazo, vencida }) => [prazo, vencida])).toEqual([
      ['2026-12-09', true],
      ['2026-12-10', false],
      ['2026-12-12', false],
    ]);
  });
});
