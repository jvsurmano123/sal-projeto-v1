import { describe, expect, it } from 'vitest';
import { loteAtivoDaLinha, type LinhaDaComposicaoDoLote, type LinhaDoLoteAtivo } from './linhasDoRebanho';

const GARROTES: LinhaDaComposicaoDoLote = {
  cabecas: 120,
  peso_medio_kg: 325,
  peso_estimado: false,
  categoria_animal: { codigo: 'garrote' },
};

const LOTE: LinhaDoLoteAtivo = {
  id: 'lote-1',
  nome: 'Garrotes A',
  local_tipo: 'pasto',
  local_id: 'pasto-1',
  lote_composicao: [
    GARROTES,
    { cabecas: 6, peso_medio_kg: 300, peso_estimado: true, categoria_animal: { codigo: 'tourinho' } },
    { cabecas: 4, peso_medio_kg: null, peso_estimado: true, categoria_animal: { codigo: 'a_revisar' } },
  ],
};

describe('D-713 · ENG-037 · lote ativo com a composição', () => {
  it('D-043 · peso de pesagem, peso estimado e linha sem peso ficam distintos', () => {
    expect(loteAtivoDaLinha(LOTE)).toEqual({
      ok: true,
      valor: {
        loteId: 'lote-1',
        nome: 'Garrotes A',
        local: { tipo: 'pasto', pastoId: 'pasto-1' },
        composicao: [
          { categoria: 'garrote', cabecas: 120, pesoMedio: { quilos: 325, origem: 'pesagem' } },
          { categoria: 'tourinho', cabecas: 6, pesoMedio: { quilos: 300, origem: 'estimado' } },
          { categoria: 'a_revisar', cabecas: 4 },
        ],
      },
    });
  });

  it('lote no curral não tem pasto', () => {
    const resultado = loteAtivoDaLinha({ ...LOTE, local_tipo: 'curral' });

    expect(resultado.ok && resultado.valor.local).toEqual({ tipo: 'curral' });
  });

  it('local, categoria ou cabeças desconhecidos são linha inválida', () => {
    const linha = GARROTES;

    expect(loteAtivoDaLinha({ ...LOTE, local_tipo: 'cocho' }).ok).toBe(false);
    expect(
      loteAtivoDaLinha({ ...LOTE, lote_composicao: [{ ...linha, categoria_animal: { codigo: 'cavalo' } }] }).ok,
    ).toBe(false);
    expect(loteAtivoDaLinha({ ...LOTE, lote_composicao: [{ ...linha, categoria_animal: null }] }).ok).toBe(false);
    expect(loteAtivoDaLinha({ ...LOTE, lote_composicao: [{ ...linha, cabecas: -1 }] }).ok).toBe(false);
  });
});
