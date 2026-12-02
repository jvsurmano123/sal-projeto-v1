import { describe, expect, it } from 'vitest';
import {
  diaDeTeste,
  fusoDeTeste,
  hectaresDeTeste,
  idDeEventoDeTeste,
  instanteDeTeste,
  quilosDeTeste,
} from '../testes/index.ts';
import { criarEventoDoTratoExecutado } from './eventoDoTratoExecutado.ts';
import type { TratoRegistrado } from './tratoExecutado.ts';

function feito25Ha(dia: string): TratoRegistrado {
  return {
    trato: {
      operacaoId: 'adubacao-out-26',
      pastoId: 'pasto-1',
      dia: diaDeTeste(dia),
      areaFeita: hectaresDeTeste(25),
      quantidade: quilosDeTeste(3750),
    },
    baixaDeEstoque: { insumoId: 'ureia', quantidade: 3750, destino: 'trato', dia: diaDeTeste(dia) },
  };
}

function dadosDoEvento(dia: string) {
  return {
    id: idDeEventoDeTeste(2),
    agora: instanteDeTeste('2026-12-02T01:30:00Z'),
    fusoDaFazenda: fusoDeTeste('America/Cuiaba'),
    fazendaId: 'fazenda-boa-vista',
    registrado: feito25Ha(dia),
  };
}

describe('D-328 · D-099a · criarEventoDoTratoExecutado: o evento do livro com a área feita e o insumo usado', () => {
  it('monta o evento trato_executado payload v1 com operação, pasto, insumo, área e quantidade', () => {
    expect(criarEventoDoTratoExecutado(dadosDoEvento('2026-12-01'))).toEqual({
      ok: true,
      valor: {
        id: idDeEventoDeTeste(2),
        tipo: 'trato_executado',
        payloadVersao: 1,
        regraVersao: 1,
        fazendaId: 'fazenda-boa-vista',
        diaFato: '2026-12-01',
        registradoEm: instanteDeTeste('2026-12-02T01:30:00Z'),
        versoesConhecidas: {},
        payload: {
          operacaoId: 'adubacao-out-26',
          pastoId: 'pasto-1',
          insumoId: 'ureia',
          areaFeita: 25,
          quantidade: 3750,
        },
      },
    });
  });

  it('D-730 · às 21h30 em Cuiabá ainda é dia 01, então o trato no dia 02 está no futuro', () => {
    expect(criarEventoDoTratoExecutado(dadosDoEvento('2026-12-02'))).toEqual({
      ok: false,
      erro: { codigo: 'dia_no_futuro', diaFato: '2026-12-02' },
    });
  });
});
