import { describe, expect, it } from 'vitest';
import { carteiraDaRegiao, equipeDaRegiao, type LinhasDaRegiao } from './regiaoDaGestao.ts';

const GESTOR = 'gestor';
const RENATA = 'renata';
const DIEGO = 'diego';

function linhas(parte: Partial<LinhasDaRegiao> = {}): LinhasDaRegiao {
  return {
    eu: GESTOR,
    hoje: '2026-12-03',
    equipe: [
      { usuario_id: GESTOR, papel: 'gestor', regiao_id: 'co', ativo: true },
      { usuario_id: RENATA, papel: 'consultor', regiao_id: 'co', ativo: true },
      { usuario_id: DIEGO, papel: 'consultor', regiao_id: 'co', ativo: false },
    ],
    usuarios: [
      { id: GESTOR, nome: 'Gestor da Silva' },
      { id: RENATA, nome: 'Renata Alves' },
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
      { id: 'c3', nome: 'Cliente sem fazenda visível' },
    ],
    atribuicoes: [
      {
        cliente_id: 'c1',
        consultor_id: RENATA,
        tipo: 'responsavel',
        inicio: '2026-01-01',
        fim: null,
        temporaria: false,
      },
      {
        cliente_id: 'c2',
        consultor_id: 'outro',
        tipo: 'responsavel',
        inicio: '2026-01-01',
        fim: null,
        temporaria: false,
      },
    ],
    contratos: [
      { cliente_id: 'c1', versao: 1, fim: '2026-12-20', situacao: 'vigente' },
      { cliente_id: 'c1', versao: 2, fim: '2027-01-20', situacao: 'vigente' },
    ],
    visitas: [
      { consultor_id: RENATA, dia: '2026-12-01', situacao: 'concluida' },
      { consultor_id: RENATA, dia: '2026-11-28', situacao: 'concluida' },
      { consultor_id: RENATA, dia: '2026-12-02', situacao: 'agendada' },
      { consultor_id: RENATA, dia: '2026-12-05', situacao: 'cancelada' },
    ],
    composicoes: [
      { fazenda_id: 'f1', cabecas: 300 },
      { fazenda_id: 'f2', cabecas: 120 },
      { fazenda_id: 'f3', cabecas: 80 },
    ],
    ...parte,
  };
}

describe('T-301 · carteira da região lida do banco (D-050)', () => {
  it('lista só os clientes com fazenda visível, com fazendas, cabeças e responsável', () => {
    const carteira = carteiraDaRegiao(linhas());
    expect(carteira.origem).toBe('banco');
    expect(carteira.regiao).toBe('Centro-Oeste');
    expect(
      carteira.clientes.map(({ nome, fazendas, cabecas, responsavel }) => [nome, fazendas, cabecas, responsavel]),
    ).toEqual([
      ['Agropecuária Boa Vista', 2, 420, 'Renata Alves'],
      ['Fazenda Aurora', 1, 80, 'consultor de outra região'],
    ]);
  });

  it('sem cálculo de saúde e NPS no banco, mostra "sem base" e nunca inventa número (D-043)', () => {
    const [boaVista] = carteiraDaRegiao(linhas()).clientes;
    expect(boaVista).toMatchObject({ saude: null, faixa: 'sem_base', nps: null, implantacao: 'sem base' });
    expect(carteiraDaRegiao(linhas()).notaMedia).toBeNull();
  });

  it('a renovação usa a última versão vigente do contrato e marca quem vence em até 60 dias', () => {
    const [boaVista, aurora] = carteiraDaRegiao(linhas()).clientes;
    expect(boaVista).toMatchObject({
      renovacaoDia: '2027-01-20',
      renovacaoNota: 'em 48 dias',
      renovacaoTom: 'warning',
    });
    expect(aurora).toMatchObject({ renovacaoDia: null, renovacaoNota: 'sem contrato', renovacaoTom: 'neutro' });
  });

  it('a diretoria, sem região própria, vê "todas as regiões"', () => {
    expect(carteiraDaRegiao(linhas({ eu: 'diretoria' })).regiao).toBe('todas as regiões');
  });
});

describe('T-300 · equipe da região lida do banco (D-050, D-338)', () => {
  it('traz só consultores ativos, com clientes, visitas do mês e da semana', () => {
    const equipe = equipeDaRegiao(linhas());
    expect(equipe.consultores).toHaveLength(1);
    expect(equipe.consultores[0]).toMatchObject({
      nome: 'Renata Alves',
      iniciais: 'RA',
      detalhe: '1 cliente · 420 cab',
      visitasFeitas: 1,
      visitasDaSemana: 2,
    });
    expect(equipe).toMatchObject({ periodo: 'dezembro 2026', clientes: 2, visitasAtrasadas: 1, renovacoesEm60Dias: 1 });
  });

  it('horas, capacidade, entregas e alertas ficam sem base enquanto o banco não registra', () => {
    const [renata] = equipeDaRegiao(linhas()).consultores;
    expect(renata).toMatchObject({
      visitasContratadas: null,
      entregasEmDia: null,
      alertas: null,
      horas: null,
      capacidade: null,
      situacao: 'sem_base',
    });
    expect(equipeDaRegiao(linhas())).toMatchObject({ cargaMedia: null, entregasPercentual: null });
  });

  it('atribuição temporária vigente aparece como troca temporária (D-338)', () => {
    const temporaria = linhas({
      atribuicoes: [
        {
          cliente_id: 'c1',
          consultor_id: RENATA,
          tipo: 'secundario',
          inicio: '2026-11-01',
          fim: '2026-12-31',
          temporaria: true,
        },
      ],
    });
    expect(equipeDaRegiao(temporaria).consultores[0]?.situacao).toBe('troca_temporaria');
  });
});
