import { describe, expect, it } from 'vitest';
import { equipeComIndicadores } from './indicadoresDaEquipe.ts';
import type { LinhasDaRegiao } from './linhasDaRegiao.ts';
import { equipeDaRegiao } from './regiaoDaGestao.ts';

function saude(fazenda: string, cliente: string, faixa: string) {
  return { fazenda_id: fazenda, cliente_id: cliente, situacao: 'calculada', nota: 40, faixa, areas: {} };
}

const LINHAS: LinhasDaRegiao = {
  eu: 'gestor',
  hoje: '2026-12-03',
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
    { id: 'f2', cliente_id: 'c1' },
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
      consultor_id: 'renata',
      tipo: 'secundario',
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
  saudes: [saude('f1', 'c1', 'vermelho'), saude('f2', 'c1', 'verde'), saude('f3', 'c2', 'amarelo')],
};

describe('T-300 · indicadores da equipe lidos do banco', () => {
  it('conta clientes no vermelho, alertas abertos e visitas contratadas das fazendas da região, só dos clientes de que o consultor é responsável; sem contrato vigente fica sem base', () => {
    const equipe = equipeComIndicadores(equipeDaRegiao(LINHAS), LINHAS, {
      alertas: [{ fazenda_id: 'f1' }, { fazenda_id: 'f2' }, { fazenda_id: 'f3' }, { fazenda_id: 'f-fora' }],
      contratos: [
        { cliente_id: 'c1', versao: 1, situacao: 'vigente', fazendas: [{ fazendaId: 'f1', frequencia: 'mensal' }] },
        {
          cliente_id: 'c1',
          versao: 2,
          situacao: 'vigente',
          fazendas: [
            { fazendaId: 'f1', frequencia: 'quinzenal' },
            { fazendaId: 'f2', frequencia: 'semanal' },
            { fazendaId: 'f-de-outra-regiao', frequencia: 'semanal' },
          ],
        },
        { cliente_id: 'c2', versao: 1, situacao: 'encerrado', fazendas: [{ fazendaId: 'f3', frequencia: 'semanal' }] },
        {
          cliente_id: 'c1',
          versao: 0,
          situacao: 'encerrado',
          fazendas: [{ fazendaId: 'f-de-outra-regiao', frequencia: 'semanal' }],
        },
      ],
    });
    expect(equipe.clientesNoVermelho).toBe(1);
    const porNome = Object.fromEntries(equipe.consultores.map((consultor) => [consultor.nome, consultor]));
    expect(porNome['Renata Alves']).toMatchObject({ visitasContratadas: 6, alertas: 2, clientesNoVermelho: 1 });
    expect(porNome['Paula Menezes']).toMatchObject({ visitasContratadas: null, alertas: 1, clientesNoVermelho: 0 });
  });

  it('entregas em dia, previstas, a vencer e o alvo continuam sem base: não há regra nem fonte no banco', () => {
    const equipe = equipeComIndicadores(equipeDaRegiao(LINHAS), LINHAS, { alertas: [], contratos: [] });
    expect(equipe.entregasAlvo).toBeNull();
    expect(equipe.entregasPercentual).toBeNull();
    expect(equipe.consultores.every((c) => c.entregasEmDia === null && c.entregasPrevistas === null)).toBe(true);
    expect(equipe.consultores.every((c) => c.entregasAVencer === null)).toBe(true);
  });
});
