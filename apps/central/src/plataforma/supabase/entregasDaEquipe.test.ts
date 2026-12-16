import { describe, expect, it } from 'vitest';
import { equipeComEntregas, SEM_ENTREGAS, type LinhasDasEntregas } from './entregasDaEquipe.ts';
import type { LinhasDaRegiao } from './linhasDaRegiao.ts';
import { equipeDaRegiao } from './regiaoDaGestao.ts';

const LINHAS: LinhasDaRegiao = {
  eu: 'gestor',
  hoje: '2026-12-08',
  equipe: [
    { usuario_id: 'gestor', papel: 'gestor', regiao_id: 'co', ativo: true },
    { usuario_id: 'renata', papel: 'consultor', regiao_id: 'co', ativo: true },
    { usuario_id: 'paula', papel: 'consultor', regiao_id: 'co', ativo: true },
  ],
  usuarios: [
    { id: 'gestor', nome: 'Marcos Coelho', ativo: true },
    { id: 'renata', nome: 'Renata Alves', ativo: true },
    { id: 'paula', nome: 'Paula Menezes', ativo: true },
  ],
  regioes: [{ id: 'co', nome: 'Centro-Oeste' }],
  fazendas: [
    { id: 'f1', cliente_id: 'c1' },
    { id: 'f3', cliente_id: 'c2' },
  ],
  clientes: [
    { id: 'c1', nome: 'Agropecuária Boa Vista' },
    { id: 'c2', nome: 'Fazenda Aurora' },
  ],
  atribuicoes: [
    {
      cliente_id: 'c1',
      consultor_id: 'renata',
      tipo: 'responsavel',
      inicio: '2026-01-01',
      fim: null,
      temporaria: false,
    },
    {
      cliente_id: 'c2',
      consultor_id: 'paula',
      tipo: 'responsavel',
      inicio: '2026-01-01',
      fim: null,
      temporaria: false,
    },
  ],
  contratos: [],
  visitas: [],
  composicoes: [],
  saudes: [],
};

const LIDAS: LinhasDasEntregas = {
  prazos: { relatorioDias: 7, fechamentoDia: 10, panDia: 15 },
  contratos: [
    { fazenda_id: 'f3', inicio: '2026-01-01' },
    { fazenda_id: 'f-de-outra-regiao', inicio: '2026-01-01' },
  ],
  ajustes: [],
  visitas: [
    {
      visita_id: 'v1',
      fazenda_id: 'f1',
      consultor_id: 'renata',
      dia: '2026-11-26',
      relatorio_entregue_em: '2026-12-02',
    },
    { visita_id: 'v2', fazenda_id: 'f1', consultor_id: 'paula', dia: '2026-11-28', relatorio_entregue_em: null },
    {
      visita_id: 'v9',
      fazenda_id: 'f-de-outra-regiao',
      consultor_id: 'renata',
      dia: '2026-11-26',
      relatorio_entregue_em: null,
    },
  ],
  fechamentos: [],
  pans: [],
};

function porNome(lidas: LinhasDasEntregas) {
  const equipe = equipeComEntregas(equipeDaRegiao(LINHAS), LINHAS, lidas);
  return {
    equipe,
    consultores: Object.fromEntries(equipe.consultores.map((consultor) => [consultor.nome, consultor])),
  };
}

describe('T-300 · D-1040 · entregas da equipe pelos prazos do padrão de alertas', () => {
  it('relatório conta para quem visitou; fechamento conta para o responsável; só fazendas da região', () => {
    const { equipe, consultores } = porNome(LIDAS);
    expect(consultores['Renata Alves']).toMatchObject({
      entregasPrevistas: 1,
      entregasVencidas: 1,
      entregasEmDia: 1,
      entregasAVencer: 0,
    });
    expect(consultores['Paula Menezes']).toMatchObject({
      entregasPrevistas: 2,
      entregasVencidas: 1,
      entregasEmDia: 0,
      entregasAVencer: 1,
    });
    expect(equipe.entregasPercentual).toBe(50);
    expect(equipe.entregasAlvo).toBeNull();
  });

  it('o ajuste da fazenda muda o prazo do fechamento', () => {
    const { consultores } = porNome({
      ...LIDAS,
      visitas: [],
      ajustes: [{ fazenda_id: 'f3', chave: 'entrega.fechamento_dia', valor: 20 }],
    });
    expect(consultores['Paula Menezes']).toMatchObject({ entregasPrevistas: 1, entregasAVencer: 0 });
  });

  it('sem padrão de alertas com prazos, as entregas ficam sem base', () => {
    const { equipe, consultores } = porNome(SEM_ENTREGAS);
    expect(equipe.entregasPercentual).toBeNull();
    expect(consultores['Renata Alves']).toMatchObject({ entregasPrevistas: null, entregasEmDia: null });
  });

  it('previstas que ainda não venceram não puxam o percentual: sem base vencida, fica sem base', () => {
    const { equipe, consultores } = porNome({ ...LIDAS, visitas: [] });
    expect(equipe.entregasPercentual).toBeNull();
    expect(consultores['Paula Menezes']).toMatchObject({
      entregasPrevistas: 1,
      entregasVencidas: 0,
      entregasAVencer: 1,
    });
  });

  it('nenhuma entrega prevista no mês deixa o percentual sem base, sem inventar 0% nem 100%', () => {
    const { equipe, consultores } = porNome({ ...LIDAS, visitas: [], contratos: [] });
    expect(equipe.entregasPercentual).toBeNull();
    expect(consultores['Paula Menezes']).toMatchObject({ entregasPrevistas: 0, entregasEmDia: 0 });
  });
});
