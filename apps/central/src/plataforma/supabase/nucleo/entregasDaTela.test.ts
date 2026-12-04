import { describe, expect, it } from 'vitest';
import { entregasDaTela, type LinhasDasEntregasDaTela } from './entregasDaTela.ts';
import { anoNoFuso } from './leitorDasEntregas.ts';

const BASE: LinhasDasEntregasDaTela = {
  anoAtual: 2026,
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
    { entrega_id: 'e1', usuario_id: 'u1' },
    { entrega_id: 'e1', usuario_id: 'u2' },
  ],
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
        visualizacoes: null,
        linkValeAte: 'sem link',
        linkVencido: 'nao',
        situacao: 'entregue',
        textoDaSituacao: 'Entregue 08/11',
      },
      {
        id: 'e1',
        pdf: { tipo: 'pan', ano: 2026, versao: 1 },
        nome: 'PAN 2026',
        versao: 'v1',
        entregueEm: '02/10',
        visualizacoes: '2×',
        linkValeAte: 'sem link',
        linkVencido: 'nao',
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

describe('T-270 · ano do dia da fazenda na leitura das entregas', () => {
  it('usa o fuso da fazenda na virada do ano', () => {
    expect(anoNoFuso(Date.parse('2026-12-31T02:00:00Z'), 'America/Cuiaba')).toBe(2026);
    expect(anoNoFuso(Date.parse('2027-01-01T02:00:00Z'), 'America/Cuiaba')).toBe(2026);
    expect(anoNoFuso(Date.parse('2027-01-01T04:00:00Z'), 'America/Cuiaba')).toBe(2027);
  });
});
