import { describe, expect, it } from 'vitest';
import { lancamentoDeTeste } from '../testes/index.ts';
import type { LancamentoNaFila } from './fotoDoAparelho.ts';
import type { FatoDoCampo } from './lancamento.ts';
import type { PayloadsDaVisita } from './payloadsDaVisita.ts';
import { respostasNoAparelho, roteiroVersaoNoAparelho } from './respostasNoAparelho.ts';

const VISITA = { visitaId: 'visita-1', autorId: 'consultor-1' };
const LOCAL = { latitude: -15.5, longitude: -56.1, precisaoEmMetros: 8 };

function naFila(fato: FatoDoCampo, troca: Partial<LancamentoNaFila> = {}): LancamentoNaFila {
  return {
    lancamento: lancamentoDeTeste(fato),
    autorId: VISITA.autorId,
    hoje: '2026-12-21',
    decisao: 'pode',
    situacao: 'aguardando_envio',
    ...troca,
  };
}

function resposta(troca: Partial<PayloadsDaVisita['roteiro_item']>, na: Partial<LancamentoNaFila> = {}) {
  const payload = {
    visitaId: VISITA.visitaId,
    itemId: 'limpo',
    situacao: 'ok',
    fotoRef: null,
    em: '2026-12-21T12:00:00Z',
    ...troca,
  } as const;
  return naFila({ tipo: 'roteiro_item', payload }, na);
}

describe('SAA-267 · placares 4 e 6 · respostas guardadas no aparelho', () => {
  it('mostra a mais nova com medida e a observação conservada', () => {
    const respostas = respostasNoAparelho(
      [
        resposta({ situacao: 'problema', observacao: 'Sobra velha', quantidadeDeFotos: 1 }),
        resposta({ em: '2026-12-21T13:00:00Z', medidas: [{ pastoId: null, valor: 22.5 }], quantidadeDeFotos: 0 }),
      ],
      VISITA,
    );
    expect(respostas.get('limpo')).toMatchObject({
      situacao: 'ok',
      medidas: [{ pastoId: null, valor: 22.5 }],
      observacao: 'Sobra velha',
      quantidadeDeFotos: 1,
      origem: 'celular',
    });
  });

  it('a foto descartada sai da conta, mesmo com o desconto antes na fila', () => {
    const foto = resposta({ quantidadeDeFotos: 1 });
    const desconto = resposta({ em: '2026-12-21T11:59:00Z', quantidadeDeFotos: 0, fotosDescartadas: 1 });
    for (const fila of [
      [foto, desconto],
      [desconto, foto],
    ])
      expect(respostasNoAparelho(fila, VISITA).get('limpo')?.quantidadeDeFotos).toBe(0);
  });

  it('deixa de fora a recusada, a de outra pessoa e a de outra visita', () => {
    const fila = [
      resposta({}, { situacao: 'recusado' }),
      resposta({}, { autorId: 'outra-pessoa' }),
      resposta({ visitaId: 'visita-2' }),
    ];
    expect(respostasNoAparelho(fila, VISITA).size).toBe(0);
  });

  it('lê a versão do roteiro com que a visita foi aberta', () => {
    const aberta = (roteiroVersaoId?: string) =>
      naFila({
        tipo: 'visita_aberta',
        payload: {
          visitaId: VISITA.visitaId,
          objetivo: 'Mensal',
          hora: '08:00',
          local: LOCAL,
          em: '2026-12-21T12:00:00Z',
          roteiroVersaoId,
        },
      });
    expect(roteiroVersaoNoAparelho([aberta('versao-1')], VISITA)).toBe('versao-1');
    expect(roteiroVersaoNoAparelho([aberta()], VISITA)).toBeNull();
  });
});
