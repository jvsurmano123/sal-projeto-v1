import { describe, expect, it } from 'vitest';
import { HOJE_NO_CAMPO, pacoteDoCampoDeTeste } from '../testes/index.ts';
import type { EventoDoPacote, SituacaoDoEvento } from './pacoteDoCampo.ts';
import { motivoDaRejeicao, situacaoParaQuemLancou } from './reenvioDoLancamento.ts';

const ORIGINAL = '01900000-0000-7000-9000-0000000000d1';
const REALOCADO = '01900000-0000-7000-9000-0000000000d2';

function evento(id: string, situacao: SituacaoDoEvento, extra: Partial<EventoDoPacote> = {}): EventoDoPacote {
  return {
    id,
    tipo: 'transferencia',
    diaFato: HOJE_NO_CAMPO,
    registradoEm: '2026-12-03T12:00:00.000Z',
    autorId: 'quem-lancou',
    situacao,
    payload: {},
    ...extra,
  };
}

function pacote(...eventos: ReadonlyArray<EventoDoPacote>) {
  return pacoteDoCampoDeTeste({ versoes: {}, eventos });
}

describe('C4 · quem lançou vê a recusa com o motivo, e o recebido com alocação como recebido', () => {
  it('a recusa comum mostra o motivo e fica rejeitada', () => {
    const lido = pacote(evento(ORIGINAL, 'rejeitado', { motivo: 'Faltou contar 2' }));
    expect(motivoDaRejeicao(lido, ORIGINAL)).toBe('Faltou contar 2');
    expect(situacaoParaQuemLancou(lido, ORIGINAL)).toBe('rejeitado');
  });

  it.each(['aceito', 'em_revisao'] as const)(
    'o pedido recebido com alocação (realocado %s) segue a situação do realocado, sem motivo de recusa',
    (situacao) => {
      const lido = pacote(
        evento(ORIGINAL, 'rejeitado', { motivo: 'Realocado no retiro de destino' }),
        evento(REALOCADO, situacao, { autorId: 'capataz-do-destino', corrigeEventoId: ORIGINAL }),
      );
      expect(situacaoParaQuemLancou(lido, ORIGINAL)).toBe(situacao);
      expect(motivoDaRejeicao(lido, ORIGINAL)).toBeNull();
    },
  );

  it('o reenvio de quem lançou não conta como recebimento', () => {
    const lido = pacote(
      evento(ORIGINAL, 'rejeitado', { motivo: 'Sem GTA' }),
      evento(REALOCADO, 'aguardando_aprovacao', { corrigeEventoId: ORIGINAL }),
    );
    expect(situacaoParaQuemLancou(lido, ORIGINAL)).toBe('rejeitado');
  });
});
