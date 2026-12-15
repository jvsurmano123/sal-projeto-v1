import { describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, HOJE_NO_CAMPO, pacoteDoCampoDeTeste } from '../testes/index.ts';
import { lotesACaminhoNosRetiros } from './transferenciasACaminho.ts';

function pacoteComTransferencia(situacao: 'aguardando_aprovacao' | 'rejeitado') {
  return pacoteDoCampoDeTeste({
    versoes: {},
    eventos: [
      {
        id: '01900000-0000-7000-9000-0000000000c1',
        tipo: 'transferencia',
        diaFato: HOJE_NO_CAMPO,
        registradoEm: '2026-12-03T12:00:00.000Z',
        autorId: '00000000-0000-4000-8018-000000000099',
        situacao,
        payload: {
          loteId: I.loteGarrotes,
          destinos: [
            {
              pastoId: I.pastoSul,
              juntarComLoteId: null,
              novoNome: 'Garrotes do Sul',
              linhas: [{ composicaoId: I.linhaGarrotes, cabecas: 100 }],
            },
          ],
        },
      },
    ],
  });
}

describe('C4 · D-967 · o lote a caminho aparece nas duas pontas', () => {
  it('na origem, o lote está partindo para o retiro de destino', () => {
    const { partindo, chegando } = lotesACaminhoNosRetiros(pacoteComTransferencia('aguardando_aprovacao'), [
      I.retiroNorte,
    ]);
    expect(partindo).toEqual([
      expect.objectContaining({ loteId: I.loteGarrotes, cabecas: 100, retiroDeDestinoId: I.retiroSul }),
    ]);
    expect(chegando).toEqual([]);
  });

  it('no destino, o lote está chegando do retiro de origem', () => {
    const { partindo, chegando } = lotesACaminhoNosRetiros(pacoteComTransferencia('aguardando_aprovacao'), [
      I.retiroSul,
    ]);
    expect(partindo).toEqual([]);
    expect(chegando).toEqual([expect.objectContaining({ loteId: I.loteGarrotes, retiroDeOrigemId: I.retiroNorte })]);
  });

  it('a transferência rejeitada não fica a caminho: o lote volta a contar na origem', () => {
    const { partindo, chegando } = lotesACaminhoNosRetiros(pacoteComTransferencia('rejeitado'), [
      I.retiroNorte,
      I.retiroSul,
    ]);
    expect([...partindo, ...chegando]).toEqual([]);
  });
});
