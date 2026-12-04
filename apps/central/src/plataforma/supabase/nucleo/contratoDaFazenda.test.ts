import { describe, expect, it } from 'vitest';
import { contratoDaTela, visitasPorMesDoContrato, type LidoDoContrato } from './contratoDaFazenda.ts';
import { contratoDaFazenda } from './leitorDoContrato.ts';

const CONTRATO = {
  id: 'c1',
  inicio: '2026-01-15',
  fim: '2027-01-14',
  situacao: 'vigente',
  fazendas: [
    { fazendaId: 'f1', frequencia: 'mensal' },
    { fazendaId: 'f2', frequencia: 'quinzenal' },
  ],
};

function lido(campos: Partial<LidoDoContrato> = {}): LidoDoContrato {
  return {
    fazendaId: 'f1',
    hojeIso: '2026-12-03',
    contrato: CONTRATO,
    visitasConcluidas: 8,
    pessoas: [
      { nome: 'Renata Alves', papel: 'consultor_responsavel' },
      { nome: 'Paulo Mendes', papel: 'consultor_secundario' },
      { nome: 'Zé Luiz', papel: 'capataz' },
    ],
    ...campos,
  };
}

describe('T-282 · D-625 · contrato lido do banco', () => {
  it('mostra vigência, dias para renovar e as visitas da frequência da fazenda', () => {
    expect(contratoDaTela(lido())).toEqual({
      vigenciaInicio: '15/01/2026',
      vigenciaFim: '14/01/2027',
      renovaEmDias: 42,
      plano: 'Contrato vigente',
      visitasPorMes: 1,
      visitasFeitas: 8,
      visitasPrevistas: 12,
      escopo: [],
      consultores: [
        { nome: 'Renata Alves', papel: 'consultor_responsavel' },
        { nome: 'Paulo Mendes', papel: 'consultor_secundario' },
      ],
    });
    expect(visitasPorMesDoContrato(CONTRATO, 'f2')).toBe(2);
  });

  it('sem contrato vigente, não inventa vigência nem visitas', () => {
    expect(contratoDaTela(lido({ contrato: null }))).toMatchObject({
      vigenciaInicio: '—',
      renovaEmDias: 0,
      plano: 'Sem contrato vigente',
      visitasPorMes: 0,
      visitasFeitas: 0,
      visitasPrevistas: 0,
    });
  });

  it('contrato vencido não mostra dias negativos', () => {
    expect(contratoDaTela(lido({ hojeIso: '2027-03-01' })).renovaEmDias).toBe(0);
  });
});

describe('T-282 · escolha do contrato da fazenda', () => {
  it('pega o contrato que cita a fazenda e devolve nulo quando nenhum cita', () => {
    const outro = { ...CONTRATO, id: 'c2', fazendas: [{ fazendaId: 'f9', frequencia: 'mensal' }] };
    expect(contratoDaFazenda([outro, CONTRATO], 'f1')?.id).toBe('c1');
    expect(contratoDaFazenda([outro], 'f1')).toBeNull();
  });

  it('ignora lista de fazendas fora do formato', () => {
    expect(contratoDaFazenda([{ ...CONTRATO, fazendas: 'invalido' }], 'f1')).toBeNull();
  });
});
