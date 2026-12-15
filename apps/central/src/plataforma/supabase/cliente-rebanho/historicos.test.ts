import { describe, expect, it } from 'vitest';
import type { LinhaDoEventoDaPagina } from './linhas.ts';
import { mapearHistoricos } from './historicos.ts';

function evento(
  parcial: Partial<LinhaDoEventoDaPagina> & Pick<LinhaDoEventoDaPagina, 'id' | 'tipo' | 'payload'>,
): LinhaDoEventoDaPagina {
  return {
    dia_fato: '2026-11-20',
    registrado_em: '2026-11-20T10:00:00.000Z',
    autor_id: 'usuario-1',
    situacao: 'aceito',
    corrige_evento_id: null,
    anula_evento_id: null,
    ...parcial,
  };
}

const LOTES = [
  { id: 'lote-1', codigo: 'L-0001', nome: 'Vacas paridas', local_tipo: 'pasto', local_id: 'pasto-1' },
  { id: 'lote-2', codigo: 'L-0002', nome: 'Garrotes', local_tipo: 'pasto', local_id: 'pasto-2' },
];

const PASTOS = [
  { id: 'pasto-1', nome: 'Mata 02', retiro: { nome: 'Mata' } },
  { id: 'pasto-2', nome: 'Sede 01', retiro: { nome: 'Sede' } },
];

const NOMES = new Map([['usuario-1', 'Carlos (capataz)']]);

describe('T-215 · históricos do rebanho pelo livro de eventos', () => {
  it('conta nascimentos por sexo, mortes, transferências e ajustes', () => {
    const resultado = mapearHistoricos({
      eventos: [
        evento({
          id: 'e1',
          tipo: 'nascimento',
          payload: {
            loteId: 'lote-1',
            linhas: [
              { sexo: 'macho', cabecas: 6 },
              { sexo: 'femea', cabecas: 5 },
            ],
          },
        }),
        evento({
          id: 'e2',
          tipo: 'morte',
          dia_fato: '2026-11-18',
          payload: { loteId: 'lote-2', cabecas: 1, observacao: 'tristeza parasitária' },
        }),
        evento({
          id: 'e3',
          tipo: 'transferencia',
          dia_fato: '2026-10-02',
          payload: {
            loteId: 'lote-2',
            destinos: [{ pastoId: 'pasto-2', linhas: [{ cabecas: 30 }] }],
          },
        }),
        evento({
          id: 'e4',
          tipo: 'contagem_ajustada',
          dia_fato: '2026-11-12',
          payload: { loteId: 'lote-2', diferenca: -4 },
        }),
      ],
      lotes: LOTES,
      pastos: PASTOS,
      nomes: NOMES,
      rebanhoAtual: 400,
    });

    expect(resultado.nascimentosMacho).toBe(6);
    expect(resultado.nascimentosFemea).toBe(5);
    expect(resultado.mortesNoPeriodo).toBe(1);
    expect(resultado.contagemDeTransferencias).toBe(1);
    expect(resultado.contagemDeAjustes).toBe(1);
    expect(resultado.meses.map((mes) => mes.id)).toEqual(['2026-11', '2026-10']);
    expect(resultado.eventos[0]).toMatchObject({
      tipo: 'nascimento',
      lote: 'L-0001 · Vacas paridas',
      quantidade: 11,
      registradoPor: 'Carlos (capataz)',
      envio: 'enviado',
    });
    expect(resultado.eventos[1]?.detalhe).toContain('tristeza parasitária');
  });

  it('só o evento em revisão pede decisão; aceito, aguardando e rejeitado ficam sem ação (D-040, D-207)', () => {
    const payload = { loteId: 'lote-2', cabecas: 1 };
    const resultado = mapearHistoricos({
      eventos: [
        evento({ id: 'r1', tipo: 'morte', situacao: 'em_revisao', payload }),
        evento({ id: 'r2', tipo: 'morte', situacao: 'aceito', payload }),
        evento({ id: 'r3', tipo: 'morte', situacao: 'aguardando_aprovacao', payload }),
        evento({ id: 'r4', tipo: 'morte', situacao: 'rejeitado', payload }),
      ],
      lotes: LOTES,
      pastos: PASTOS,
      nomes: NOMES,
      rebanhoAtual: 100,
    });
    const acoes = new Map(resultado.eventos.map((item) => [item.id, item.acao]));
    expect(acoes).toEqual(
      new Map([
        ['r1', 'decidir-revisao'],
        ['r2', null],
        ['r3', null],
        ['r4', null],
      ]),
    );
  });

  it('com o livro vazio não divide por zero e devolve listas vazias', () => {
    const resultado = mapearHistoricos({ eventos: [], lotes: LOTES, pastos: PASTOS, nomes: NOMES, rebanhoAtual: 0 });
    expect(resultado.mesesComNascimento).toBe(1);
    expect(resultado.meses).toEqual([]);
    expect(resultado.eventos).toEqual([]);
    expect(resultado.periodo).toBe('sem eventos');
  });
});
