import { describe, expect, it } from 'vitest';
import { entregasDaTela, type LinhasDasEntregasDaTela } from './entregasDaTela.ts';
import { anoNoFuso } from './leitorDasEntregas.ts';

const AGORA = Date.parse('2026-12-02T15:00:00Z');

const BASE: LinhasDasEntregasDaTela = {
  anoAtual: 2026,
  agora: AGORA,
  fuso: 'America/Cuiaba',
  entregas: [
    { id: 'e1', documento_versao_id: 'v1', entregue_em: '2026-10-02T18:00:00Z' },
    { id: 'e2', documento_versao_id: 'v2', entregue_em: '2026-11-08T18:00:00Z' },
  ],
  versoes: [
    { id: 'v1', documento_id: 'd1', numero: 1, publicado_em: '2026-10-01T18:00:00Z' },
    { id: 'v2', documento_id: 'd2', numero: 2, publicado_em: '2026-11-07T18:00:00Z' },
  ],
  documentos: [
    { id: 'd1', tipo: 'pan', ano: 2026, versao_publicada_id: 'v3' },
    { id: 'd2', tipo: 'plano_tatico', ano: 2026, versao_publicada_id: 'v2' },
  ],
  leituras: [
    { entrega_id: 'e1', usuario_id: 'u1', lida_em: '2026-10-03T12:00:00Z' },
    { entrega_id: 'e1', usuario_id: 'u2', lida_em: '2026-10-04T12:00:00Z' },
  ],
  aberturas: [],
  links: [],
};

describe('T-270 · D-170 · entregas lidas do banco', () => {
  it('nomeia o documento, conta visualizações e marca o que mudou depois da entrega', () => {
    const resultado = entregasDaTela(BASE);
    expect(resultado.ano).toBe(2026);
    expect(resultado.entregas).toEqual([
      {
        id: 'e2',
        nome: 'Plano tático 2026',
        versao: 'v2',
        entregueEm: '08/11',
        aberturas: { quantidade: 0, ultima: null },
        link: { situacao: 'sem_link' },
        situacao: 'entregue',
        textoDaSituacao: 'Entregue 08/11',
      },
      {
        id: 'e1',
        pdf: { tipo: 'pan', ano: 2026, versao: 1 },
        nome: 'PAN 2026',
        versao: 'v1',
        entregueEm: '02/10',
        aberturas: { quantidade: 2, ultima: '04/10 08:00' },
        link: { situacao: 'sem_link' },
        situacao: 'mudou',
        textoDaSituacao: 'Mudou após a entrega · emitir nova versão',
      },
    ]);
  });

  it('marca a entrega antiga como substituída quando o mesmo documento foi entregue de novo', () => {
    const linhas: LinhasDasEntregasDaTela = {
      ...BASE,
      entregas: [
        { id: 'e1', documento_versao_id: 'v1', entregue_em: '2026-10-02T18:00:00Z' },
        { id: 'e2', documento_versao_id: 'v2', entregue_em: '2026-11-08T18:00:00Z' },
      ],
      versoes: [
        { id: 'v1', documento_id: 'd1', numero: 1, publicado_em: '2026-10-01T18:00:00Z' },
        { id: 'v2', documento_id: 'd1', numero: 2, publicado_em: '2026-11-07T18:00:00Z' },
      ],
      documentos: [{ id: 'd1', tipo: 'pan', ano: 2026, versao_publicada_id: 'v2' }],
    };
    const resultado = entregasDaTela(linhas);
    expect(resultado.entregas.map((entrega) => [entrega.id, entrega.situacao])).toEqual([
      ['e2', 'entregue'],
      ['e1', 'substituida'],
    ]);
  });

  it('monta o painel de versões do documento entregue por último', () => {
    const resultado = entregasDaTela(BASE);
    expect(resultado.rascunho.titulo).toBe('Plano tático 2026');
    expect(resultado.rascunho.versoes).toEqual([{ versao: 'v2', texto: 'publicada 07/11', detalhes: [] }]);
    expect(resultado.totalNoAno).toBe(2);
  });

  it('sem documento, o painel fica vazio e nada é inventado', () => {
    const resultado = entregasDaTela({ ...BASE, entregas: [], versoes: [], documentos: [], leituras: [] });
    expect(resultado.entregas).toEqual([]);
    expect(resultado.rascunho.titulo).toBe('Nenhum documento');
    expect(resultado.totalNoAno).toBe(0);
  });
});

describe('T-270 · D-949 · aberturas e link de cada entrega', () => {
  const ABERTURAS = [
    { entrega_id: 'e2', aberta_em: '2026-11-20T13:10:00Z' },
    { entrega_id: 'e2', aberta_em: '2026-11-25T22:45:00Z' },
  ];

  it('conta as aberturas do link e as leituras no app e mostra a última no fuso da fazenda', () => {
    const [nova] = entregasDaTela({ ...BASE, aberturas: ABERTURAS }).entregas;
    expect(nova?.aberturas).toEqual({ quantidade: 2, ultima: '25/11 18:45' });
  });

  it('o link mais novo da entrega diz se vale, venceu ou foi revogado', () => {
    const link = (vence_em: string, revogado_em: string | null) => ({
      id: 'l1',
      entrega_id: 'e2',
      criado_em: '2026-11-10T12:00:00Z',
      vence_em,
      revogado_em,
    });
    const ativo = entregasDaTela({ ...BASE, links: [link('2026-12-10T12:00:00Z', null)] }).entregas[0];
    const vencido = entregasDaTela({ ...BASE, links: [link('2026-12-01T12:00:00Z', null)] }).entregas[0];
    const revogado = entregasDaTela({ ...BASE, links: [link('2026-12-10T12:00:00Z', '2026-11-11T12:00:00Z')] })
      .entregas[0];
    expect(ativo?.link).toEqual({ situacao: 'ativo', linkId: 'l1', venceEm: '10/12' });
    expect(vencido?.link).toEqual({ situacao: 'vencido', linkId: 'l1', venceuEm: '01/12' });
    expect(revogado?.link).toEqual({ situacao: 'revogado', linkId: 'l1' });
  });

  it('o relatório da visita e o fechamento entram na lista com o tipo e a versão', () => {
    const resultado = entregasDaTela({
      ...BASE,
      entregas: [
        { id: 'e3', documento_versao_id: 'v3', entregue_em: '2026-11-30T18:00:00Z' },
        { id: 'e4', documento_versao_id: 'v4', entregue_em: '2026-11-29T18:00:00Z' },
      ],
      versoes: [
        { id: 'v3', documento_id: 'd3', numero: 2, publicado_em: '2026-11-30T18:00:00Z' },
        { id: 'v4', documento_id: 'd4', numero: 1, publicado_em: '2026-11-29T18:00:00Z' },
      ],
      documentos: [
        { id: 'd3', tipo: 'relatorio_visita', ano: 2026, versao_publicada_id: 'v3' },
        { id: 'd4', tipo: 'fechamento_consumo', ano: 2026, versao_publicada_id: 'v4' },
      ],
    });
    expect(resultado.entregas.map(({ nome, versao }) => [nome, versao])).toEqual([
      ['Relatório de visita 2026', 'v2'],
      ['Fechamento de consumo 2026', 'v1'],
    ]);
  });
});

describe('T-270 · ano do dia da fazenda na leitura das entregas', () => {
  it('usa o fuso da fazenda na virada do ano', () => {
    expect(anoNoFuso(Date.parse('2026-12-31T02:00:00Z'), 'America/Cuiaba')).toBe(2026);
    expect(anoNoFuso(Date.parse('2027-01-01T02:00:00Z'), 'America/Cuiaba')).toBe(2026);
    expect(anoNoFuso(Date.parse('2027-01-01T04:00:00Z'), 'America/Cuiaba')).toBe(2027);
  });
});
