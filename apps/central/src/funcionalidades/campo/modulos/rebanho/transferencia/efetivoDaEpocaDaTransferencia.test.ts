import { describe, expect, it } from 'vitest';
import { animaisDiaDoLoteNaEpoca, aplicarLancamento, cabecasDoLote, type EventoDaEpoca } from '@central/dominio';
import { IDS_DO_CAMPO as I, lancamentoDeTeste, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { destinosDoPayload, type EstadoDaTransferencia } from './estadoDaTransferencia.ts';

const EVENTO_ID = '01900000-0000-7000-9000-000000000145';

describe('E16.2.1 · a mudança de pasto do lote inteiro não vira divisão', () => {
  it('usa o payload real da tela e mantém o rebanho antes da transferência', () => {
    const foto = pacoteDoCampoDeTeste({ versoes: {} });
    const lote = foto.lotes.find((candidato) => candidato.id === I.loteGarrotes);
    if (lote === undefined) throw new Error('sem lote de teste');
    const estado: EstadoDaTransferencia = {
      passo: 'destino',
      loteId: lote.id,
      modo: 'todos',
      destinos: [
        {
          chave: 0,
          pastoId: I.pastoIpe,
          quantidade: '',
          escolha: 'juntar',
          juntarComLoteId: '',
          novoNome: '',
        },
      ],
      proxima: 1,
    };
    const destinos = destinosDoPayload(foto, lote, estado);
    expect(destinos[0]?.novoNome).toBe(lote.nome);
    const aplicado = aplicarLancamento(
      foto,
      lancamentoDeTeste(
        { tipo: 'transferencia', payload: { loteId: lote.id, destinos } },
        { id: EVENTO_ID, diaFato: '2026-11-15' },
      ),
      '2026-12-03',
    );
    if (!aplicado.ok) throw new Error('a projeção recusou a transferência');
    const depois = aplicado.valor.lotes.find((candidato) => candidato.id === lote.id);
    expect(depois?.pastoId).toBe(I.pastoIpe);
    expect(depois === undefined ? 0 : cabecasDoLote(depois)).toBe(cabecasDoLote(lote));

    const evento: EventoDaEpoca = {
      id: EVENTO_ID,
      tipo: 'transferencia',
      diaFato: '2026-11-15',
      payload: { loteId: lote.id, destinos },
    };
    const animaisDia = animaisDiaDoLoteNaEpoca({
      lote: { id: lote.id, cabecasAtuais: cabecasDoLote(lote), criadoEm: '2025-01-01' },
      eventos: [evento],
      lotesExistentes: foto.lotes.map((candidato) => candidato.id),
      inicio: '2026-11-01',
      fim: '2026-11-30',
    });
    expect(animaisDia).toEqual({ ok: true, valor: cabecasDoLote(lote) * 30 });
  });
});
