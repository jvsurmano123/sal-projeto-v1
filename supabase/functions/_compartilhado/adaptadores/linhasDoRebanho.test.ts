import assert from 'node:assert/strict';
import {
  cabecasPorCategoriaDosLotes,
  loteAtivoDaLinha,
  lotesComSuplementoAtual,
  type LinhaDaComposicaoDoLote,
  type LinhaDoLoteAtivo,
} from './linhasDoRebanho.ts';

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

Deno.test('D-713 · ENG-037 · lote ativo com a composição', async (t) => {
  await t.step('D-043 · peso de pesagem, peso estimado e linha sem peso ficam distintos', () => {
    assert.deepEqual(loteAtivoDaLinha(LOTE), {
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

  await t.step('lote no curral não tem pasto', () => {
    const resultado = loteAtivoDaLinha({ ...LOTE, local_tipo: 'curral' });

    assert.deepEqual(resultado.ok && resultado.valor.local, { tipo: 'curral' });
  });

  await t.step('local, categoria ou cabeças desconhecidos são linha inválida', () => {
    const linha = GARROTES;

    assert.equal(loteAtivoDaLinha({ ...LOTE, local_tipo: 'cocho' }).ok, false);
    assert.equal(
      loteAtivoDaLinha({ ...LOTE, lote_composicao: [{ ...linha, categoria_animal: { codigo: 'cavalo' } }] }).ok,
      false,
    );
    assert.equal(loteAtivoDaLinha({ ...LOTE, lote_composicao: [{ ...linha, categoria_animal: null }] }).ok, false);
    assert.equal(loteAtivoDaLinha({ ...LOTE, lote_composicao: [{ ...linha, cabecas: -1 }] }).ok, false);
  });
});

Deno.test('D-300 · cabeças por categoria somam a composição dos lotes ativos, sem a categoria a revisar', () => {
  const garrotes = { cabecas: 40, peso_medio_kg: null, peso_estimado: false, categoria_animal: { codigo: 'garrote' } };
  const aRevisar = { cabecas: 3, peso_medio_kg: null, peso_estimado: false, categoria_animal: { codigo: 'a_revisar' } };

  assert.deepEqual(
    cabecasPorCategoriaDosLotes([
      { ...LOTE, lote_composicao: [garrotes, aRevisar] },
      { ...LOTE, id: 'lote-2', lote_composicao: [{ ...garrotes, cabecas: 60 }] },
    ]),
    { ok: true, valor: [{ categoria: 'garrote', cabecas: 100 }] },
  );
  assert.equal(cabecasPorCategoriaDosLotes([{ ...LOTE, lote_composicao: [{ ...garrotes, cabecas: -1 }] }]).ok, false);
});

Deno.test('D-300 · o suplemento em uso do lote acompanha cada linha da composição, sem a categoria a revisar', () => {
  assert.deepEqual(lotesComSuplementoAtual([LOTE], [{ lote_id: 'lote-1', suplemento_id: 'mineral' }]), {
    ok: true,
    valor: [
      { categoria: 'garrote', cabecas: 120, suplementoId: 'mineral' },
      { categoria: 'tourinho', cabecas: 6, suplementoId: 'mineral' },
    ],
  });
  assert.deepEqual(lotesComSuplementoAtual([{ ...LOTE, lote_composicao: [GARROTES] }], []), {
    ok: true,
    valor: [{ categoria: 'garrote', cabecas: 120, suplementoId: null }],
  });
});
