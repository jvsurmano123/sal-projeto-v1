import { describe, expect, it } from 'vitest';
import { pacoteDoCampoDeTeste } from '../testes/index.ts';
import { aplicarAcaoGerada } from './aplicarRotina.ts';
import type { LancamentoNaFila } from './fotoDoAparelho.ts';
import type { FatoDoCampo } from './lancamento.ts';
import {
  fotosQueCabem,
  kmDaVisita,
  minutosNaFazenda,
  resumoDaVisita,
  visitaEmAndamento,
  visitasNoAparelho,
} from './visitaNoAparelho.ts';

const CONSULTOR = 'c0000000-0000-4000-8000-000000000001';
const OUTRO = 'c0000000-0000-4000-8000-000000000002';
const VISITA = 'v0000000-0000-4000-8000-000000000001';
const LOCAL = { latitude: -15.5, longitude: -56.1, precisaoEmMetros: 8 };

let sequencia = 0;

function naFila(
  fato: FatoDoCampo,
  opcoes: { readonly autorId?: string; readonly situacao?: LancamentoNaFila['situacao'] } = {},
): LancamentoNaFila {
  sequencia += 1;
  return {
    lancamento: {
      id: `e${String(sequencia)}`,
      fazendaId: 'f1',
      diaFato: '2026-12-07',
      registradoEm: '2026-12-07T10:00:00Z',
      payloadVersao: 3,
      regraVersao: '2',
      versoesConhecidas: {},
      ...fato,
    },
    autorId: opcoes.autorId ?? CONSULTOR,
    hoje: '2026-12-07',
    decisao: 'pode',
    situacao: opcoes.situacao ?? 'aguardando_envio',
  };
}

const ABERTA = naFila({
  tipo: 'visita_aberta',
  payload: {
    visitaId: VISITA,
    objetivo: 'Visita mensal',
    hora: '07:30',
    local: LOCAL,
    em: '2026-12-07T07:41:00-04:00',
    kmInicial: 84212,
  },
});

describe('E1 · D-948 · visita montada a partir da fila do aparelho', () => {
  it('junta abertura, roteiro, observação e km da mesma visita', () => {
    const [visita] = visitasNoAparelho(
      [
        ABERTA,
        naFila({
          tipo: 'roteiro_item',
          payload: {
            visitaId: VISITA,
            itemId: 'cochos',
            situacao: 'ok',
            fotoRef: null,
            em: '2026-12-07T08:00:00-04:00',
          },
        }),
        naFila({
          tipo: 'roteiro_item',
          payload: {
            visitaId: VISITA,
            itemId: 'mortalidade',
            situacao: 'atencao',
            fotoRef: null,
            em: '2026-12-07T08:10:00-04:00',
          },
        }),
        naFila({
          tipo: 'roteiro_item',
          payload: {
            visitaId: VISITA,
            itemId: 'mortalidade',
            situacao: 'problema',
            fotoRef: 'e9',
            em: '2026-12-07T08:20:00-04:00',
          },
        }),
        naFila({
          tipo: 'observacao',
          payload: { visitaId: VISITA, texto: '4 carcaças no Aroeira 1', em: '2026-12-07T08:30:00-04:00' },
        }),
        naFila({
          tipo: 'odometro_final',
          payload: { visitaId: VISITA, km: 84384, fotoRef: null, em: '2026-12-07T11:40:00-04:00' },
        }),
      ],
      CONSULTOR,
    );
    expect(visita).toEqual({
      visitaId: VISITA,
      objetivo: 'Visita mensal',
      hora: '07:30',
      abertaEm: '2026-12-07T07:41:00-04:00',
      kmInicial: 84212,
      kmFinal: 84384,
      respostas: { cochos: 'ok', mortalidade: 'problema' },
      observacoes: ['4 carcaças no Aroeira 1'],
      encerradaEm: null,
      acoes: [],
    });
    expect(visita === undefined ? null : resumoDaVisita(visita)).toEqual({ respondidos: 2, problemas: 1, atencoes: 0 });
    expect(visita === undefined ? null : kmDaVisita(visita)).toBe(172);
  });

  it('o km final que chega depois do encerramento não muda a visita, como no servidor (E1.4)', () => {
    const [visita] = visitasNoAparelho(
      [
        ABERTA,
        naFila({
          tipo: 'odometro_final',
          payload: { visitaId: VISITA, km: 84384, fotoRef: null, em: '2026-12-07T11:40:00-04:00' },
        }),
        naFila({
          tipo: 'visita_encerrada',
          payload: { visitaId: VISITA, local: LOCAL, em: '2026-12-07T11:43:00-04:00', tempoNaFazendaMinutos: 242 },
        }),
        naFila({
          tipo: 'odometro_final',
          payload: { visitaId: VISITA, km: 90000, fotoRef: null, em: '2026-12-07T12:00:00-04:00' },
        }),
        naFila({
          tipo: 'visita_encerrada',
          payload: { visitaId: VISITA, local: LOCAL, em: '2026-12-07T12:01:00-04:00', tempoNaFazendaMinutos: 260 },
        }),
      ],
      CONSULTOR,
    );
    expect(visita?.kmFinal).toBe(84384);
    expect(visita?.encerradaEm).toBe('2026-12-07T11:43:00-04:00');
  });

  it('ignora lançamentos de outra pessoa, recusados ou de visita sem abertura no aparelho', () => {
    const visitas = visitasNoAparelho(
      [
        naFila(ABERTA.lancamento, { autorId: OUTRO }),
        naFila(ABERTA.lancamento, { situacao: 'rejeitado' }),
        naFila({ tipo: 'observacao', payload: { visitaId: 'outra', texto: 'solta', em: '2026-12-07T08:00:00-04:00' } }),
        naFila({ tipo: 'chuva', payload: { retiroId: 'r1', leituras: [] } }),
      ],
      CONSULTOR,
    );
    expect(visitas).toEqual([]);
  });

  it('a visita em andamento é a aberta e ainda não encerrada', () => {
    const encerrada = visitasNoAparelho(
      [
        ABERTA,
        naFila({
          tipo: 'visita_encerrada',
          payload: { visitaId: VISITA, local: LOCAL, em: '2026-12-07T11:43:00-04:00', tempoNaFazendaMinutos: 242 },
        }),
      ],
      CONSULTOR,
    );
    expect(visitaEmAndamento(encerrada)).toBeNull();
    expect(visitaEmAndamento(visitasNoAparelho([ABERTA], CONSULTOR))?.visitaId).toBe(VISITA);
  });
});

describe('E1 · tempo, km e espaço para fotos', () => {
  it('conta os minutos na fazenda desde a abertura', () => {
    expect(minutosNaFazenda('2026-12-07T07:41:00-04:00', Date.parse('2026-12-07T11:42:30-04:00'))).toBe(241);
    expect(minutosNaFazenda('2026-12-07T07:41:00-04:00', Date.parse('2026-12-07T07:00:00-04:00'))).toBe(0);
  });

  it('sem os dois odômetros, ou com o final menor, não há km da visita', () => {
    expect(kmDaVisita({ kmInicial: null, kmFinal: 84384 })).toBeNull();
    expect(kmDaVisita({ kmInicial: 84384, kmFinal: 84212 })).toBeNull();
  });

  it('estima quantas fotos ainda cabem no celular', () => {
    expect(fotosQueCabem(2_100_000_000)).toBe(1400);
    expect(fotosQueCabem(13_600_000)).toBe(9);
    expect(fotosQueCabem(-1)).toBe(0);
  });
});

describe('E1 · ação gerada no item do roteiro', () => {
  const ACAO = {
    acaoId: 'a0000000-0000-4000-8000-000000000001',
    visitaId: VISITA,
    itemId: 'mortalidade',
    titulo: 'Recolher carcaças do Aroeira 1',
    detalhe: null,
    area: 'rebanho',
    prioridade: 'alta',
    prazo: '2026-12-10',
    responsavelId: OUTRO,
    em: '2026-12-07T08:40:00-04:00',
  } as const;

  it('a visita guarda a ação gerada com o item de origem', () => {
    const [visita] = visitasNoAparelho([ABERTA, naFila({ tipo: 'acao_gerada', payload: ACAO })], CONSULTOR);
    expect(visita?.acoes).toEqual([
      { acaoId: ACAO.acaoId, itemId: 'mortalidade', titulo: ACAO.titulo, responsavelId: OUTRO, prazo: '2026-12-10' },
    ]);
  });

  it('a ação entra nas ações do aparelho uma vez só, aberta e com origem na visita', () => {
    const pacote = pacoteDoCampoDeTeste({ acoes: [] });
    const primeira = aplicarAcaoGerada(pacote, ACAO);
    if (!primeira.ok) throw new Error('a ação gerada deveria entrar no pacote');
    expect(primeira.valor.acoes).toMatchObject([{ id: ACAO.acaoId, origem: 'visita', situacao: 'aberta' }]);
    const segunda = aplicarAcaoGerada(primeira.valor, ACAO);
    expect(segunda.ok && segunda.valor.acoes).toHaveLength(1);
  });
});
