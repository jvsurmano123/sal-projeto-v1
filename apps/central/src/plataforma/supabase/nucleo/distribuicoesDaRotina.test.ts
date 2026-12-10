import { describe, expect, it } from 'vitest';
import type { LinhasDasDistribuicoes } from '../fazendaDoDono/distribuicoesDaFazenda.ts';
import { distribuicoesDaRotina } from './distribuicoesDaRotina.ts';

const BASE: LinhasDasDistribuicoes = {
  fuso: 'America/Cuiaba',
  agora: Date.parse('2026-12-03T12:00:00Z'),
  inicio: '2026-11-04',
  fim: '2026-12-03',
  eventos: [
    {
      id: 'e1',
      dia_fato: '2026-11-30',
      registrado_em: '2026-11-30T10:41:00Z',
      autor_id: 'u1',
      situacao: 'aceito',
      payload: {
        cochoId: 'c1',
        sacos: 7,
        suplementoId: 's1',
        detalhes: { cochoRuim: false, reservatorio: { sacosAntes: 2 } },
      },
    },
    {
      id: 'e2',
      dia_fato: '2026-11-28',
      registrado_em: '2026-11-28T10:52:00Z',
      autor_id: 'u1',
      situacao: 'em_revisao',
      payload: { cochoId: 'c1', sacos: 9, suplementoId: 's1', detalhes: { cochoRuim: true } },
    },
  ],
  eventosDoRebanho: [],
  cochos: [{ id: 'c1', pasto_id: 'p1' }],
  pastos: [
    { id: 'p1', nome: 'Pasto 12', retiro_id: 'r1', ativo: true },
    { id: 'p2', nome: 'Aroeira', retiro_id: 'r1', ativo: true },
  ],
  retiros: [{ id: 'r1', nome: 'Sede' }],
  pesos: [{ suplementoId: 's1', pesoKg: 30 }],
  lotes: [{ id: 'l1', nome: 'Vacas', situacao: 'ativo', criado_em: '2025-01-01T12:00:00Z' }],
  composicoes: [{ lote_id: 'l1', categoria_id: 'k1', cabecas: 120 }],
  panPublicados: [],
  panItens: [],
  panRebanho: [],
  suplementos: [{ id: 's1', consumo_referencia_g: 400 }],
  nomes: [{ usuarioId: 'u1', nome: 'Zé Luiz' }],
};

describe('T-265 · D-210 · histórico de distribuições lido do banco', () => {
  it('resume sacos, kg por saco e pastos sem distribuição', () => {
    const resultado = distribuicoesDaRotina(BASE);
    expect(resultado.periodo).toBe('04/11/2026 – 03/12/2026');
    expect(resultado.sacosNoPeriodo).toBe(16);
    expect(resultado.kgPorSaco).toBe(30);
    expect(resultado.pastosNoTotal).toBe(2);
    expect(resultado.pastosSemDistribuicao).toEqual(['Aroeira']);
    expect(resultado.retiros).toEqual(['Sede']);
  });

  it('lê cocho, reservatório e situação do envio de cada lançamento', () => {
    const [recente, antigo] = distribuicoesDaRotina(BASE).lancamentos;
    expect(recente).toMatchObject({
      id: 'e1',
      data: '30/11 06:41',
      retiro: 'Sede',
      pasto: 'Pasto 12',
      sacosAntes: 2,
      sacosAdicionados: 7,
      reservatorio: 'Sim',
      qualidade: 'boa',
      envio: 'enviado',
    });
    expect(antigo).toMatchObject({ id: 'e2', reservatorio: 'Não possui', qualidade: 'ruim', envio: 'revisao' });
  });

  it('sem evento, o resumo zera e todos os pastos aparecem sem distribuição', () => {
    const resultado = distribuicoesDaRotina({ ...BASE, eventos: [] });
    expect(resultado.sacosNoPeriodo).toBe(0);
    expect(resultado.lancamentosNoFiltro).toBe(0);
    expect(resultado.pastosSemDistribuicao).toEqual(['Pasto 12', 'Aroeira']);
  });
});
