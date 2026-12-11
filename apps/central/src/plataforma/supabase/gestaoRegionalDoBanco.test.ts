import { describe, expect, it } from 'vitest';
import { aprovacoesDaRegiao, relatorioDaRegiao } from './aprovacoesERelatorioDaRegiao.ts';
import { capacidadeEMargemDaRegiao, distribuicaoDaRegiao, type LinhasDaCarga } from './cargaDaRegiao.ts';
import type { LinhasDoNucleo } from './consumoDoPan.ts';
import { nucleoDaRegiao } from './nucleoDaRegiao.ts';
import type { LinhasDaRegiao } from './regiaoDaGestao.ts';
import { rotuloDoTrimestre, satisfacaoDaRegiao, type LinhaDaResposta } from './satisfacaoDaRegiao.ts';

const GESTOR = 'gestor';
const RENATA = 'renata';
const PAULA = 'paula';

const LINHAS: LinhasDaRegiao = {
  eu: GESTOR,
  hoje: '2026-12-03',
  equipe: [
    { usuario_id: GESTOR, papel: 'gestor', regiao_id: 'co', ativo: true },
    { usuario_id: RENATA, papel: 'consultor', regiao_id: 'co', ativo: true },
    { usuario_id: PAULA, papel: 'consultor', regiao_id: 'co', ativo: true },
  ],
  usuarios: [
    { id: GESTOR, nome: 'Marcos Coelho', ativo: true },
    { id: RENATA, nome: 'Renata Alves', ativo: true },
    { id: PAULA, nome: 'Paula Menezes', ativo: true },
  ],
  regioes: [{ id: 'co', nome: 'Centro-Oeste' }],
  fazendas: [
    { id: 'f1', cliente_id: 'c1' },
    { id: 'f2', cliente_id: 'c2' },
  ],
  clientes: [
    { id: 'c1', nome: 'Agropecuária Boa Vista' },
    { id: 'c2', nome: 'Fazenda Aurora' },
  ],
  atribuicoes: [
    { cliente_id: 'c1', consultor_id: RENATA, tipo: 'responsavel', inicio: '2026-01-01', fim: null, temporaria: false },
    { cliente_id: 'c1', consultor_id: PAULA, tipo: 'secundario', inicio: '2026-01-01', fim: null, temporaria: false },
    {
      cliente_id: 'c1',
      consultor_id: PAULA,
      tipo: 'responsavel',
      inicio: '2026-12-01',
      fim: '2026-12-20',
      temporaria: true,
    },
    { cliente_id: 'c2', consultor_id: PAULA, tipo: 'responsavel', inicio: '2026-01-01', fim: null, temporaria: false },
  ],
  contratos: [{ cliente_id: 'c1', versao: 2, fim: '2027-06-30', situacao: 'vigente' }],
  visitas: [
    { consultor_id: RENATA, dia: '2026-12-01', situacao: 'concluida' },
    { consultor_id: PAULA, dia: '2026-11-10', situacao: 'concluida' },
  ],
  composicoes: [{ fazenda_id: 'f1', cabecas: 1200 }],
  saudes: [],
};

const CARGA: LinhasDaCarga = {
  visitas: [
    {
      consultor_id: RENATA,
      fazenda_id: 'f1',
      dia: '2026-12-01',
      situacao: 'concluida',
      checkin_em: '2026-12-01T11:00:00Z',
      checkout_em: '2026-12-01T15:30:00Z',
    },
    {
      consultor_id: PAULA,
      fazenda_id: 'f2',
      dia: '2026-11-10',
      situacao: 'concluida',
      checkin_em: '2026-11-10T11:00:00Z',
      checkout_em: '2026-11-10T17:00:00Z',
    },
    {
      consultor_id: RENATA,
      fazenda_id: 'f1',
      dia: '2026-12-02',
      situacao: 'agendada',
      checkin_em: null,
      checkout_em: null,
    },
  ],
  capacidades: [
    { usuario_id: RENATA, horas_por_mes: 120, vigente_desde: '2026-01-01' },
    { usuario_id: RENATA, horas_por_mes: 140, vigente_desde: '2026-12-01' },
    { usuario_id: RENATA, horas_por_mes: 160, vigente_desde: '2027-01-01' },
  ],
  contratos: [
    { id: 'k1', cliente_id: 'c1', versao: 1 },
    { id: 'k2', cliente_id: 'c1', versao: 2 },
  ],
  valores: [
    { contrato_id: 'k1', contrato_versao: 1, mensalidade: 3000 },
    { contrato_id: 'k2', contrato_versao: 1, mensalidade: 4200 },
    { contrato_id: 'k2', contrato_versao: 2, mensalidade: 4800 },
  ],
};

function resposta(id: string, nota: number, cliente = 'c1'): LinhaDaResposta {
  return {
    id,
    cliente_id: cliente,
    respondente_id: `dono-${id}`,
    nota,
    comentario: '',
    respondido_em: `2026-11-${id.padStart(2, '0')}T12:00:00Z`,
    trimestre: '2026-T4',
  };
}

describe('T-305 · capacidade e custo vindos do banco', () => {
  it('soma as horas de check-in a check-out das visitas concluídas do mês e usa a capacidade vigente', () => {
    const tela = capacidadeEMargemDaRegiao(LINHAS, CARGA);
    expect(tela.origem).toBe('banco');
    expect(tela.carga).toEqual([
      { id: PAULA, nome: 'Paula Menezes', horas: 0, capacidade: null },
      { id: RENATA, nome: 'Renata Alves', horas: 4.5, capacidade: 140 },
    ]);
  });

  it('D-054 · a mensalidade vem do valor mais recente do contrato vigente e o total sem base fica nulo', () => {
    const tela = capacidadeEMargemDaRegiao(LINHAS, CARGA);
    expect(tela.clientes.map(({ cliente, mensalidade }) => [cliente, mensalidade])).toEqual([
      ['Agropecuária Boa Vista', 4800],
      ['Fazenda Aurora', null],
    ]);
    expect(tela.clientes[0]?.consultor).toBe('Renata Alves');
    expect(tela.total.mensalidade).toBeNull();
    expect(tela.total.custoDoMes).toBeNull();
  });
});

describe('T-307 · carteira para distribuir', () => {
  it('mostra o responsável fixo, o secundário e até quando vai a troca temporária', () => {
    const tela = distribuicaoDaRegiao(LINHAS, CARGA);
    expect(tela.clientes[0]).toEqual({
      id: 'c1',
      nome: 'Agropecuária Boa Vista',
      detalhe: '1 fazenda',
      horasPorMes: 1.5,
      responsavel: RENATA,
      secundario: PAULA,
      trocaAte: '2026-12-20',
      semConsultor: false,
    });
    expect(tela.clientes[1]?.horasPorMes).toBe(2);
  });
});

describe('T-306 · satisfação (D-641, D-642)', () => {
  it('calcula o NPS do trimestre e esconde o NPS do consultor com menos de 3 respostas', () => {
    const tela = satisfacaoDaRegiao(LINHAS, [
      resposta('1', 10),
      resposta('2', 9),
      resposta('3', 3),
      resposta('4', 8, 'c2'),
    ]);
    expect(tela.nps).toBe(25);
    expect(tela.notasBaixas).toBe(1);
    expect(tela.respondentes).toBe(4);
    expect(tela.consultores).toEqual([
      { nome: 'Paula Menezes', nps: null, visita: null, observacao: '1 resposta, poucas para mostrar' },
      { nome: 'Renata Alves', nps: 33, visita: null, observacao: '3 respostas no trimestre' },
    ]);
    expect(tela.respostas[0]?.origem).toBe('Resposta de 04/11 · consultor Paula Menezes');
  });

  it('sem resposta o NPS fica sem base', () => {
    expect(satisfacaoDaRegiao(LINHAS, []).nps).toBeNull();
    expect(rotuloDoTrimestre('2026-12-03')).toBe('4º trimestre 2026');
  });
});

describe('T-302 · núcleo da região', () => {
  const nucleo: LinhasDoNucleo = {
    fazendas: [
      { id: 'f1', cliente_id: 'c1', regiao_id: 'co' },
      { id: 'f2', cliente_id: 'c2', regiao_id: 'co' },
    ],
    documentos: [
      { fazenda_id: 'f1', ano: 2025, versao_publicada_id: 'v-velha' },
      { fazenda_id: 'f1', ano: 2026, versao_publicada_id: 'v1' },
    ],
    itens: [
      { documento_versao_id: 'v1', categoria_id: 'garrote', mes: 12, g_cab_dia: 200, suplemento_id: 's1' },
      { documento_versao_id: 'v1', categoria_id: 'garrote', mes: 1, g_cab_dia: 100, suplemento_id: 's1' },
      { documento_versao_id: 'v-velha', categoria_id: 'garrote', mes: 12, g_cab_dia: 999, suplemento_id: 's1' },
    ],
    rebanho: [
      { documento_versao_id: 'v1', categoria_id: 'garrote', mes: 12, cabecas: 1000 },
      { documento_versao_id: 'v1', categoria_id: 'garrote', mes: 1, cabecas: 1000 },
    ],
    suplementos: [{ id: 's1', nome: 'Mineral Máxima 80' }],
  };

  it('soma g/cab/dia × cabeças × dias do mês do PAN publicado mais recente e conta quem está sem plano', () => {
    const tela = nucleoDaRegiao(LINHAS, nucleo);
    expect(tela.janela).toBe('dez 2026 – nov 2027');
    expect(tela.epocas.slice(0, 7)).toEqual(['aguas', 'aguas', 'aguas', 'aguas', 'aguas', 'seca', 'seca']);
    expect(tela.agrupamentos.nucleo).toEqual([
      {
        id: 'Mineral Máxima 80',
        nome: 'Mineral Máxima 80',
        detalhe: '1 cliente',
        toneladas: [6.2, 3.1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      },
    ]);
    expect(tela.agrupamentos.consultor[0]?.nome).toBe('Renata Alves');
    expect(tela.agrupamentos.regiao[0]?.nome).toBe('Centro-Oeste');
    expect(tela.clientesSemPlano).toBe(1);
  });
});

describe('T-303 e T-308 · aprovações e relatório', () => {
  it('lista as entregas pendentes da mais antiga para a mais nova, sem números inventados', () => {
    const tela = aprovacoesDaRegiao(
      LINHAS,
      [
        { id: 'p2', titulo: 'PAN v3', detalhe: '', solicitado_em: '2026-12-03T10:00:00Z', solicitante_id: RENATA },
        {
          id: 'p1',
          titulo: 'Relatório',
          detalhe: '1ª revisão',
          solicitado_em: '2026-11-30T10:00:00Z',
          solicitante_id: PAULA,
        },
      ],
      { despesas: [], partes: [], visitas: [], fazendas: [], fotos: [] },
    );
    expect(tela.entregas.map(({ id, quando }) => [id, quando])).toEqual([
      ['p1', 'há 3 dias'],
      ['p2', 'hoje'],
    ]);
    expect(tela.entregas[0]?.detalhe).toBe('Paula Menezes · enviado 30/11 · 1ª revisão');
    expect(tela.entregas[0]?.celulasAlteradas).toBeNull();
    expect(tela.despesas).toEqual([]);
  });

  it('agrupa as despesas enviadas por consultor e mês, com fazenda, recibo e rateio', () => {
    const tela = aprovacoesDaRegiao(LINHAS, [], {
      despesas: [
        {
          id: 'd1',
          consultor_id: RENATA,
          dia: '2026-12-01',
          categoria: 'km',
          km: 60,
          valor: 81,
          detalhe: '100 → 160',
          foto_ref: null,
          visita_id: 'visita-1',
          sem_comprovante: false,
          motivo_sem_comprovante: null,
          valor_por_km: 1.35,
        },
        {
          id: 'd2',
          consultor_id: RENATA,
          dia: '2026-12-02',
          categoria: 'alimentacao',
          km: null,
          valor: 40,
          detalhe: '',
          foto_ref: null,
          visita_id: null,
          sem_comprovante: true,
          motivo_sem_comprovante: 'Sem nota no restaurante.',
          valor_por_km: null,
        },
      ],
      partes: [{ despesa_id: 'd2', cliente_id: 'c1', valor: 20, repassar: true }],
      visitas: [{ id: 'visita-1', fazenda_id: 'f1' }],
      fazendas: [{ id: 'f1', nome: 'Fazenda Boa Vista' }],
      fotos: [],
    });
    expect(tela.despesas).toHaveLength(1);
    const grupo = tela.despesas[0];
    expect(grupo?.consultor).toBe('Renata Alves');
    expect(grupo?.mes).toBe('dezembro 2026');
    expect(
      grupo?.itens.map(({ id, fazenda, comprovante, categoria, item }) => [id, fazenda, comprovante, categoria, item]),
    ).toEqual([
      ['d1', 'Fazenda Boa Vista', 'odometro', 'Km (odômetro)', '100 → 160'],
      ['d2', 'sem visita', 'sem_comprovante', 'Alimentação', 'Alimentação'],
    ]);
    expect(grupo?.itens[0]?.origemDoKm).toBe('estimado');
    expect(grupo?.itens[1]?.partes).toEqual([{ cliente: 'Agropecuária Boa Vista', valor: 20, repassar: true }]);
  });

  it('o recibo com foto assinada ganha o link e o sem foto fica sem link', () => {
    const recibo = {
      id: 'd3',
      consultor_id: RENATA,
      dia: '2026-12-02',
      categoria: 'hospedagem',
      km: null,
      valor: 280,
      detalhe: 'Hotel',
      foto_ref: 'despesa/d3/recibo.jpg',
      visita_id: null,
      sem_comprovante: false,
      motivo_sem_comprovante: null,
      valor_por_km: null,
    };
    const tela = aprovacoesDaRegiao(LINHAS, [], {
      despesas: [recibo, { ...recibo, id: 'd4', foto_ref: 'despesa/d4/sumiu.jpg' }],
      partes: [],
      visitas: [],
      fazendas: [],
      fotos: [{ despesa_id: 'd3', url: 'https://central.test/assinada/d3.jpg' }],
    });
    expect(tela.despesas[0]?.itens.map(({ id, comprovante, fotoUrl }) => [id, comprovante, fotoUrl])).toEqual([
      ['d3', 'recibo', 'https://central.test/assinada/d3.jpg'],
      ['d4', 'recibo', null],
    ]);
  });

  it('o relatório usa só o que tem base e escreve "sem base" no resto', () => {
    const tela = relatorioDaRegiao(LINHAS, { carga: CARGA, respostas: [resposta('1', 10)], autor: GESTOR });
    expect(tela.indicadores).toEqual([
      { rotulo: 'Saúde média', valor: 'sem base' },
      { rotulo: 'Visitas', valor: '1' },
      { rotulo: 'Entregas em dia', valor: 'sem base' },
      { rotulo: 'NPS', valor: '+100' },
    ]);
    expect(tela.geradoEm).toBe('Central Máxima · gerado em 03/12/2026 por Marcos Coelho');
  });
});
