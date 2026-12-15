import type { DadosDosSaldosDaTelaDeEstoque } from '@central/aplicacao';
import { describe, expect, it } from 'vitest';
import { avisosDaFazenda } from './avisosDaFazenda.ts';
import { distribuicoesDaFazenda, type LinhasDasDistribuicoes } from './distribuicoesDaFazenda.ts';
import { documentosDaFazenda } from './documentosDaFazenda.ts';
import { entregasDaFazenda, type LinhasDasEntregas } from './entregasDaFazenda.ts';
import type { ProjecaoDeInsumos } from '../nucleo/calculoDaProjecaoDeInsumos.ts';
import { estoqueDaFazenda } from './estoqueDaFazenda.ts';
import { diaComSemana, horaNoFuso, somarDias } from './formatos.ts';
import { linhaDoTempoDaFazenda } from './linhaDoTempoDaFazenda.ts';
import { revisoesDaFazenda } from './revisoesDaFazenda.ts';

const FUSO = 'America/Cuiaba';
const NOMES = [
  { usuarioId: 'cons', nome: 'Renata' },
  { usuarioId: 'vaq', nome: 'Zé' },
];

const ENTREGAS: LinhasDasEntregas = {
  fuso: FUSO,
  nomes: NOMES,
  entregas: [
    {
      id: 'e1',
      documento_versao_id: 'v1',
      arquivo_caminho: 'f/e1.pdf',
      entregue_por: 'cons',
      entregue_em: '2026-11-10T14:00:00Z',
      comentario_consultor: null,
    },
    {
      id: 'e2',
      documento_versao_id: 'v2',
      arquivo_caminho: 'f/e2.pdf',
      entregue_por: 'outro',
      entregue_em: '2026-11-20T14:00:00Z',
      comentario_consultor: 'Começar a silagem.',
    },
  ],
  versoes: [
    { id: 'v1', documento_id: 'd1', numero: 1, resumo_impacto: null },
    { id: 'v2', documento_id: 'd2', numero: 3, resumo_impacto: 'Seca mais longa' },
  ],
  documentos: [
    { id: 'd1', tipo: 'pan', ano: 2027, versao_publicada_id: 'v1' },
    { id: 'd2', tipo: 'fechamento_consumo', ano: null, versao_publicada_id: 'outra' },
  ],
  leituras: [{ entrega_id: 'e1', lida_em: '2026-11-11T02:30:00Z' }],
};

describe('T-401 · entregas recebidas vêm do banco', () => {
  const [nova, lida] = entregasDaFazenda(ENTREGAS);

  it('mais nova primeiro, com tipo, versão e quem entregou', () => {
    expect(nova).toMatchObject({ id: 'e2', tipo: 'Fechamento', versao: 3, vigente: 'nao', autora: 'Equipe Máxima' });
    expect(lida).toMatchObject({ id: 'e1', titulo: 'PAN 2027', tipo: 'PAN', vigente: 'sim', autora: 'Renata' });
  });

  it('E2 · vigente e lida não dependem do dia da entrega nem da leitura; só o detalhe muda', () => {
    const dias = ['2026-12-14T23:50:00Z', '2026-12-15T00:45:00Z', '2026-12-15T03:59:00Z', '2027-01-01T04:01:00Z'];
    const lidas = dias.map((entregue_em) => {
      const [unica] = entregasDaFazenda({
        ...ENTREGAS,
        entregas: ENTREGAS.entregas.filter((linha) => linha.id === 'e1').map((linha) => ({ ...linha, entregue_em })),
        leituras: [{ entrega_id: 'e1', lida_em: entregue_em }],
      });
      return unica;
    });
    expect(lidas.map((entrega) => [entrega?.vigente, entrega?.nova])).toEqual(dias.map(() => ['sim', 'nao']));
    expect(lidas.map((entrega) => entrega?.detalhe)).toEqual([
      'v1 · entregue 14/12',
      'v1 · entregue 14/12',
      'v1 · entregue 14/12',
      'v1 · entregue 01/01',
    ]);
  });

  it('D-174 · a leitura da pessoa marca a entrega como lida no dia da fazenda', () => {
    expect(nova).toMatchObject({ nova: 'sim', lidaEm: null });
    expect(lida).toMatchObject({ nova: 'nao', lidaEm: '10/11' });
  });

  it('sem comentário nem resumo não inventa texto do consultor', () => {
    expect(lida).toMatchObject({ resumo: 'PAN 2027', comentario: 'O consultor não deixou comentário.', numeros: [] });
  });
});

describe('T-404 · revisões de sincronização vêm do campo', () => {
  const revisoes = revisoesDaFazenda({
    fuso: FUSO,
    nomes: NOMES,
    revisoes: [
      {
        evento_id: 'ev1',
        motivo: 'conflito_versao',
        detalhe: { agregados: ['lote:1', 'suplemento:2'] },
        criado_em: 'x',
      },
      { evento_id: 'sumiu', motivo: 'conflito_versao', detalhe: {}, criado_em: 'y' },
    ],
    eventos: [
      {
        id: 'ev1',
        tipo: 'distribuicao',
        dia_fato: '2026-11-30',
        registrado_em: '2026-11-30T12:05:00Z',
        autor_id: 'vaq',
        payload: { sacos: 12 },
      },
    ],
  });

  it('mostra o lançamento, quem fez e no que bateu', () => {
    expect(revisoes).toHaveLength(1);
    expect(revisoes[0]).toMatchObject({
      id: 'ev1',
      titulo: 'Distribuição · 12 sacos',
      detalhe: 'Zé',
      antesLocal: 'o lote, o estoque de suplemento antes deste envio',
    });
    expect(revisoes[0]?.ladoB.quando).toBe('Zé · 30/11 08:05');
  });

  it('D-206 · as opções são lançar este também ou descartar', () => {
    expect(revisoes[0]?.opcoes.map((opcao) => opcao.decisao)).toEqual(['dois', 'A']);
  });
});

describe('T-411 · histórico de distribuições do campo', () => {
  const linhas: LinhasDasDistribuicoes = {
    fuso: FUSO,
    agora: Date.parse('2026-12-03T13:00:00Z'),
    inicio: '2026-11-04',
    fim: '2026-12-03',
    nomes: NOMES,
    eventosDoRebanho: [],
    cochos: [{ id: 'c1', pasto_id: 'p1' }],
    pastos: [
      { id: 'p1', nome: 'Sede 5', retiro_id: 'r1', ativo: true },
      { id: 'p2', nome: 'Mata 4', retiro_id: 'r1', ativo: true },
      { id: 'p3', nome: 'Velho', retiro_id: null, ativo: false },
    ],
    retiros: [{ id: 'r1', nome: 'Sede' }],
    pesos: [{ suplementoId: 's1', pesoKg: 30 }],
    lotes: [{ id: 'l1', nome: 'Vacas', situacao: 'ativo', criado_em: '2025-01-01T12:00:00Z' }],
    composicoes: [{ lote_id: 'l1', categoria_id: 'k1', cabecas: 120 }],
    panPublicados: [],
    panItens: [],
    panRebanho: [],
    suplementos: [{ id: 's1', consumo_referencia_g: 400 }],
    eventos: [
      {
        id: 'd1',
        dia_fato: '2026-12-01',
        registrado_em: '2026-12-01T11:00:00Z',
        autor_id: 'vaq',
        situacao: 'aceito',
        payload: {
          cochoId: 'c1',
          suplementoId: 's1',
          sacos: 9,
          detalhes: { cochoRuim: true, reservatorio: { sacosAntes: 2, sacosColocados: 9 }, local: null },
        },
      },
    ],
  };
  const historico = distribuicoesDaFazenda(linhas);

  it('soma sacos, pastos atendidos e lista quem ficou sem distribuição', () => {
    expect(historico).toMatchObject({
      periodo: '04/11/2026 – 03/12/2026',
      pastosAtendidos: 1,
      pastosTotal: 2,
      pastosSemDistribuicao: ['Mata 4'],
      totalDeSacos: 9,
      lancamentosComCochoRuim: 1,
      pesoDoSacoKg: 30,
      atualizadoAs: '09:00',
    });
  });

  it('cada lançamento traz pasto, retiro, cocho, sobra e local sem inventar GPS', () => {
    expect(historico.lancamentos[0]).toMatchObject({
      dia: '01/12 · ter',
      pasto: 'Sede 5',
      retiro: 'Sede',
      cocho: 'ruim',
      sobraAntes: 'sim',
      local: 'sem local',
      lancadoPor: 'Zé',
      envio: 'enviado',
    });
  });

  it('sem embalagem conhecida o peso do saco fica sem base', () => {
    expect(distribuicoesDaFazenda({ ...linhas, pesos: [] }).pesoDoSacoKg).toBeNull();
  });
});

describe('T-408 · linha do tempo junta campo, entregas e ações', () => {
  const eventos = linhaDoTempoDaFazenda({
    fuso: FUSO,
    nomes: NOMES,
    eventos: [
      {
        id: 'm',
        tipo: 'morte',
        registrado_em: '2026-12-02T15:00:00Z',
        autor_id: 'vaq',
        situacao: 'em_revisao',
        payload: { cabecas: 1 },
      },
    ],
    entregas: entregasDaFazenda(ENTREGAS).map((entrega) => ({ ...entrega, entregueEm: '2026-11-20T14:00:00Z' })),
    acoes: [
      {
        id: 'a',
        titulo: 'Limpar cocho',
        criado_em: '2026-11-01T12:00:00Z',
        feita_em: '2026-12-03T12:00:00Z',
        feita_por: 'vaq',
      },
    ],
    visitas: [],
    alertas: [],
  });

  it('mais recente primeiro, com categoria e revisão marcada', () => {
    expect(eventos.map((evento) => evento.categoria)).toEqual(['acao', 'rebanho', 'entrega', 'entrega', 'acao']);
    expect(eventos[1]).toMatchObject({
      tom: 'danger',
      titulo: 'Morte · 1 cabeças',
      emRevisao: 'conflito de sincronização',
    });
    expect(eventos[0]).toMatchObject({ dia: '03/12 · qui', hora: '08:00', detalhe: 'por Zé' });
  });
});

describe('T-405 · estoque real respeita quem vê R$ (D-054)', () => {
  const semProjecao: ProjecaoDeInsumos = {
    hoje: '2026-12-03',
    ano: 2026,
    mesAtual: 11,
    reais: 'nao',
    pan: 'nao',
    rebanho: 'sem_rebanho',
    insumos: [],
    fontesForaDaConta: [],
    semConversao: [],
  };
  const saldos: DadosDosSaldosDaTelaDeEstoque = {
    podeVerReais: 'nao',
    atualizadoHaMin: 0,
    insumos: [
      {
        id: 's',
        nome: 'Sal',
        tipo: 'suplemento',
        unidade: 'sc',
        saldo: 12,
        minimo: 20,
        duraDias: null,
        custoMedio: 90,
        custoPor: 'sc',
      },
    ],
    batidas: [],
    meses: [],
    consumo: [],
  };

  it('sem permissão o custo some e sem consumo não há previsão inventada', () => {
    const estoque = estoqueDaFazenda(saldos, semProjecao);
    expect(estoque.compras).toEqual([]);
    expect(estoque.desembolsoEstimado).toBeNull();
    expect(estoque.saldos[0]).toMatchObject({ saldo: '12 sacos', custoMedio: null, urgencia: 'danger' });
  });

  it('quem vê R$ recebe o custo médio', () => {
    expect(estoqueDaFazenda({ ...saldos, podeVerReais: 'sim' }, semProjecao).saldos[0]?.custoMedio).toBe(90);
  });
});

describe('T-407 e notificações', () => {
  it('documentos publicados com versão e validade do ano', () => {
    const { documentos } = documentosDaFazenda(
      [
        { id: 'a', tipo: 'pan', ano: 2025, versao_publicada_id: 'v', numero: 2, vigente_desde: null },
        { id: 'b', tipo: 'pan', ano: 2027, versao_publicada_id: 'v', numero: 1, vigente_desde: null },
      ],
      '2026-12-03',
    );
    expect(documentos.map((documento) => [documento.nome, documento.situacao])).toEqual([
      ['PAN 2027', 'em_dia'],
      ['PAN 2025', 'vencido'],
    ]);
  });

  it('avisos saem das pendências reais', () => {
    const avisos = avisosDaFazenda({
      hoje: '2026-12-03',
      revisoes: revisoesDaFazenda({ fuso: FUSO, nomes: [], revisoes: [], eventos: [] }),
      entregas: entregasDaFazenda(ENTREGAS),
      aprovacoesPendentes: 2,
      acoes: [
        { id: 'v', titulo: 'Vencida', prazo: '2026-12-01', situacao: 'aberta' },
        { id: 'f', titulo: 'Feita', prazo: '2026-12-01', situacao: 'feita' },
      ],
    });
    expect(avisos.map((aviso) => aviso.gravidade)).toEqual(['danger', 'warning', 'info']);
    expect(avisos[1]?.titulo).toBe('2 pedidos esperando aprovação');
  });
});

describe('formatos no fuso da fazenda', () => {
  it('converte para o dia e a hora locais', () => {
    expect(horaNoFuso('2026-12-03T03:30:00Z', FUSO)).toBe('23:30');
    expect(diaComSemana(somarDias('2026-12-31', 1))).toBe('01/01 · sex');
  });
});
