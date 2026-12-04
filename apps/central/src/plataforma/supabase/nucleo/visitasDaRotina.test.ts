import { describe, expect, it } from 'vitest';
import { visitasDaRotina, type LidoDasVisitas, type VisitaLida } from './visitasDaRotina.ts';
import { visitasLidas } from './leitorDasVisitas.ts';

function visita(campos: Partial<VisitaLida> = {}): VisitaLida {
  return {
    id: 'v1',
    dia: '2026-12-05',
    objetivo: 'Visita técnica',
    situacao: 'agendada',
    relatorio: '',
    consultorId: 'c1',
    ...campos,
  };
}

function lido(visitas: readonly VisitaLida[]): LidoDasVisitas {
  return { visitas, nomes: new Map([['c1', 'Renata Alves']]) };
}

describe('T-260 · D-183 · visitas lidas do banco', () => {
  it('mostra a data com dia da semana, o consultor e a situação do relatório', () => {
    const resultado = visitasDaRotina(lido([visita()]));
    expect(resultado.visitas).toEqual([
      {
        id: 'v1',
        data: '05/12 · sáb',
        tipo: 'Visita técnica',
        quem: 'Renata Alves',
        relatorio: { situacao: 'agendada', texto: 'Agendada' },
        resultado: null,
      },
    ]);
  });

  it('concluída sem relatório aparece como pendência, e concluída com relatório como registrada', () => {
    const resultado = visitasDaRotina(
      lido([
        visita({ id: 'v1', situacao: 'concluida', relatorio: '' }),
        visita({ id: 'v2', situacao: 'concluida', relatorio: 'Tudo conferido' }),
        visita({ id: 'v3', situacao: 'em_andamento' }),
      ]),
    );
    expect(resultado.visitas.map((item) => item.relatorio.texto)).toEqual([
      'Em andamento',
      'Concluída · relatório registrado',
      'Concluída · falta o relatório',
    ]);
  });

  it('esconde a visita cancelada e ordena da mais recente para a mais antiga', () => {
    const resultado = visitasDaRotina(
      lido([
        visita({ id: 'antiga', dia: '2026-09-16' }),
        visita({ id: 'cancelada', situacao: 'cancelada' }),
        visita({ id: 'nova', dia: '2026-12-05' }),
      ]),
    );
    expect(resultado.visitas.map((item) => item.id)).toEqual(['nova', 'antiga']);
  });
});

describe('T-260 · leitura da linha de visita', () => {
  it('mantém a situação conhecida e descarta a desconhecida', () => {
    const lidas = visitasLidas([
      { id: 'v1', dia: '2026-12-05', objetivo: 'Visita', situacao: 'em_andamento', relatorio: '', consultor_id: 'c1' },
      { id: 'v2', dia: '2026-12-06', objetivo: 'Visita', situacao: 'situacao_nova', relatorio: '', consultor_id: 'c1' },
    ]);
    expect(lidas).toEqual([
      {
        id: 'v1',
        dia: '2026-12-05',
        objetivo: 'Visita',
        situacao: 'em_andamento',
        relatorio: '',
        consultorId: 'c1',
      },
    ]);
  });
});
