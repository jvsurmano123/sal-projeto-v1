import { describe, expect, it } from 'vitest';
import { consolidarFazendasDoCliente, type FazendaParaConsolidarDoCliente } from './consolidadoDoCliente.ts';

function fazenda(ajustes: Partial<FazendaParaConsolidarDoCliente> & { readonly fazendaId: string }) {
  return {
    nome: ajustes.fazendaId,
    cabecas: 0,
    ua: 0,
    areaEfetivaHa: 0,
    entregasRecebidas: 0,
    indiceDeExecucao: null,
    alertasCriticos: 0,
    linhaDeBase: { situacao: 'sem_implantacao' as const },
    ...ajustes,
  };
}

const SERRA = fazenda({
  fazendaId: 'serra',
  cabecas: 1000,
  ua: 800,
  areaEfetivaHa: 1000,
  entregasRecebidas: 3,
  indiceDeExecucao: 82,
  alertasCriticos: 1,
  linhaDeBase: { situacao: 'fechada', inicio: '2026-03-10', fim: '2026-06-09' },
});

const AURORA = fazenda({
  fazendaId: 'aurora',
  cabecas: 500,
  ua: 400,
  areaEfetivaHa: 250,
  entregasRecebidas: 2,
  indiceDeExecucao: 70,
  alertasCriticos: 0,
});

const CONFINAMENTO = fazenda({
  fazendaId: 'confinamento',
  cabecas: 300,
  ua: 330,
  areaEfetivaHa: 0,
  entregasRecebidas: 1,
});

describe('D-1029 · D-160 a D-169 · consolidado do cliente com várias fazendas', () => {
  it('uma fazenda: o consolidado é a própria fazenda e a lotação é UA ÷ área', () => {
    const consolidado = consolidarFazendasDoCliente([SERRA]);
    expect(consolidado).toMatchObject({
      fazendas: 1,
      cabecas: 1000,
      ua: 800,
      areaEfetivaHa: 1000,
      lotacao: { uaPorHa: 0.8, fazendasNaConta: 1 },
      entregasRecebidas: 3,
    });
  });

  it('várias fazendas: soma cabeças, UA, área e entregas; a lotação é ponderada pela área (não é média das lotações)', () => {
    const consolidado = consolidarFazendasDoCliente([SERRA, AURORA]);
    expect(consolidado.cabecas).toBe(1500);
    expect(consolidado.ua).toBe(1200);
    expect(consolidado.areaEfetivaHa).toBe(1250);
    expect(consolidado.entregasRecebidas).toBe(5);
    expect(consolidado.lotacao?.uaPorHa).toBeCloseTo(0.96, 10);
    expect(consolidado.lotacao?.fazendasNaConta).toBe(2);
  });

  it('fazenda sem área efetiva fica fora da lotação, mas as cabeças, as UA e as entregas dela somam', () => {
    const consolidado = consolidarFazendasDoCliente([SERRA, AURORA, CONFINAMENTO]);
    expect(consolidado.fazendas).toBe(3);
    expect(consolidado.cabecas).toBe(1800);
    expect(consolidado.ua).toBe(1530);
    expect(consolidado.areaEfetivaHa).toBe(1250);
    expect(consolidado.entregasRecebidas).toBe(6);
    expect(consolidado.lotacao).toEqual({ uaPorHa: 1200 / 1250, fazendasNaConta: 2 });
    expect(consolidado.porFazenda.map(({ fazendaId, naLotacao }) => [fazendaId, naLotacao])).toEqual([
      ['serra', true],
      ['aurora', true],
      ['confinamento', false],
    ]);
  });

  it('nenhuma fazenda com área: não há lotação consolidada (sem base), e não um zero inventado', () => {
    const consolidado = consolidarFazendasDoCliente([CONFINAMENTO]);
    expect(consolidado.lotacao).toBeNull();
    expect(consolidado.areaEfetivaHa).toBe(0);
  });

  it('lista por fazenda o índice de execução, os alertas críticos e a linha de base de cada uma', () => {
    const consolidado = consolidarFazendasDoCliente([SERRA, CONFINAMENTO]);
    expect(consolidado.porFazenda).toEqual([
      {
        fazendaId: 'serra',
        nome: 'serra',
        indiceDeExecucao: 82,
        alertasCriticos: 1,
        linhaDeBase: { situacao: 'fechada', inicio: '2026-03-10', fim: '2026-06-09' },
        naLotacao: true,
      },
      {
        fazendaId: 'confinamento',
        nome: 'confinamento',
        indiceDeExecucao: null,
        alertasCriticos: 0,
        linhaDeBase: { situacao: 'sem_implantacao' },
        naLotacao: false,
      },
    ]);
  });

  it('sem fazendas o consolidado é vazio', () => {
    expect(consolidarFazendasDoCliente([])).toEqual({
      fazendas: 0,
      fazendasSemAcessoAoPbc: 0,
      cabecas: 0,
      ua: 0,
      areaEfetivaHa: 0,
      lotacao: null,
      entregasRecebidas: 0,
      porFazenda: [],
    });
  });

  it('fazenda sem acesso ao PBC fica fora da soma e o consolidado diz quantas ficaram fora', () => {
    const consolidado = consolidarFazendasDoCliente([SERRA, AURORA], 1);
    expect(consolidado.fazendas).toBe(2);
    expect(consolidado.fazendasSemAcessoAoPbc).toBe(1);
    expect(consolidado.cabecas).toBe(1500);
    expect(consolidado.lotacao).toEqual({ uaPorHa: 1200 / 1250, fazendasNaConta: 2 });
  });

  it('contagem inválida de fazendas sem acesso vira zero', () => {
    expect(consolidarFazendasDoCliente([SERRA], -2).fazendasSemAcessoAoPbc).toBe(0);
    expect(consolidarFazendasDoCliente([SERRA], 1.5).fazendasSemAcessoAoPbc).toBe(0);
  });

  it('área negativa ou inválida conta como sem área', () => {
    const consolidado = consolidarFazendasDoCliente([fazenda({ fazendaId: 'x', ua: 10, areaEfetivaHa: Number.NaN })]);
    expect(consolidado.lotacao).toBeNull();
    expect(consolidado.porFazenda[0]?.naLotacao).toBe(false);
  });
});
