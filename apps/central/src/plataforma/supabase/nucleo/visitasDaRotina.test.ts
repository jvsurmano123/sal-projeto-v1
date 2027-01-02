import { describe, expect, it } from 'vitest';
import { bancoDeTeste, FAZENDA_NO_BANCO } from '../fazendaDoDono/bancoDaFazendaDeTeste.ts';
import { linhasDasEntregasDeTeste } from '../fazendaDoDono/relatoriosEntreguesDeTeste.ts';
import { criarLeitorDasVisitas, visitasLidas } from './leitorDasVisitas.ts';
import { visitasDaRotina, type LidoDasVisitas, type VisitaLida } from './visitasDaRotina.ts';

function visita(campos: Partial<VisitaLida> = {}): VisitaLida {
  return {
    id: 'v1',
    dia: '2026-12-05',
    objetivo: 'Visita técnica',
    situacao: 'agendada',
    consultorId: 'c1',
    ...campos,
  };
}

function lido(visitas: readonly VisitaLida[], entregas: LidoDasVisitas['entregas'] = new Map()): LidoDasVisitas {
  return { visitas, nomes: new Map([['c1', 'Renata Alves']]), entregas, fuso: 'America/Cuiaba' };
}

const LINHA = {
  id: 'v1',
  fazenda_id: 'f1',
  versao: 1,
  consultor_id: 'consultora',
  dia: '2026-12-21',
  hora: '08:30',
  objetivo: 'Visita técnica',
  situacao: 'concluida',
  roteiro: [],
  km_inicial: null,
  km_final: null,
  checkin_em: null,
  checkout_em: null,
  relatorio: 'Observação geral',
  motivo: null,
};
const ILEGIVEL = { ...LINHA, id: 'v2', dia: '2026-12-20', roteiro: [{ formato: 'desconhecido' }] };

describe('T-260 · D-183 · visitas lidas do banco', () => {
  it('mostra a data com dia da semana, o consultor e a situação do relatório', () => {
    expect(visitasDaRotina(lido([visita()])).visitas).toEqual([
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

  it('SAA-267 · placar 18 · diz se o relatório foi entregue, com a data', () => {
    const entregas = new Map([['v2', { entregueEm: '2026-12-21T22:20:00Z', versao: 2 }]]);
    const visitas = [
      visita({ id: 'v1', situacao: 'concluida' }),
      visita({ id: 'v2', situacao: 'concluida' }),
      visita({ id: 'v3', situacao: 'em_andamento' }),
    ];
    expect(visitasDaRotina(lido(visitas, entregas)).visitas.map((item) => item.relatorio)).toEqual([
      { situacao: 'agendada', texto: 'Em andamento' },
      { situacao: 'entregue', texto: 'Entregue em 21/12 às 18:20 · versão 2' },
      { situacao: 'rascunho', texto: 'Falta entregar' },
    ]);
  });

  it('esconde a visita cancelada e ordena da mais recente para a mais antiga', () => {
    const visitas = [
      visita({ id: 'antiga', dia: '2026-09-16' }),
      visita({ id: 'cancelada', situacao: 'cancelada' }),
      visita({ id: 'nova', dia: '2026-12-05' }),
    ];
    expect(visitasDaRotina(lido(visitas)).visitas.map((item) => item.id)).toEqual(['nova', 'antiga']);
  });
});

describe('SAA-267 · placar 2 e 18 · leitura da linha de visita', () => {
  it('situação ou roteiro que a tela não entende vira visita com falha, sem sumir', () => {
    const linhas = [LINHA, ILEGIVEL, { ...LINHA, id: 'v3', situacao: 'situacao_nova' }];
    expect(visitasLidas(linhas).map(({ id, situacao }) => [id, situacao])).toEqual([
      ['v1', 'concluida'],
      ['v2', 'ilegivel'],
      ['v3', 'ilegivel'],
    ]);
  });

  it('visita cancelada continua escondida mesmo com roteiro ilegível', () => {
    expect(visitasLidas([{ ...ILEGIVEL, situacao: 'cancelada' }])[0]?.situacao).toBe('cancelada');
  });

  it('o leitor junta a última versão entregue e mantém as outras com uma visita ilegível', async () => {
    const { cliente } = bancoDeTeste({
      ...FAZENDA_NO_BANCO,
      visita: [LINHA, ILEGIVEL],
      ...linhasDasEntregasDeTeste([
        { id: 'e2', visitaId: 'v1', numero: 2, entregueEm: '2026-12-22T12:00:00Z' },
        { id: 'e1', visitaId: 'v1', numero: 1 },
      ]),
    });
    const historico = await criarLeitorDasVisitas(cliente)('f1');
    expect(historico).toMatchObject({
      ok: true,
      valor: {
        origem: 'real',
        conteudo: {
          visitas: [
            { id: 'v1', quem: 'Ana Prado', relatorio: { texto: 'Entregue em 22/12 às 08:00 · versão 2' } },
            { id: 'v2', falha: 'ilegivel' },
          ],
        },
      },
    });
  });

  it('sem conseguir ler as entregas, falha em vez de dizer que falta entregar', async () => {
    const { cliente } = bancoDeTeste({ ...FAZENDA_NO_BANCO, visita: [LINHA], entrega: undefined });
    expect((await criarLeitorDasVisitas(cliente)('f1')).ok).toBe(false);
  });
});
