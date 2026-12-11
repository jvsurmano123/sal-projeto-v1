import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { criarDecidirSugestaoDoFechamento } from './decidirSugestaoDoFechamento.ts';
import { criarRepositorioDasFormulasEmMemoria } from '../../testes/repositorioDasFormulasEmMemoria.ts';

const FAZENDA = 'fazenda-boa-vista';
const CONSULTOR: UsuarioParaAutorizar = {
  id: 'bruno',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};
const SUGESTAO = {
  categoriaId: 'garrote',
  suplemento: 'Proteinado 0,1%',
  nucleoGramasPorCabeca: 340,
  nucleoDePct: 40,
  nucleoParaPct: 52,
  versaoNova: 2,
  ingredientes: [
    { nome: 'Núcleo', deKgPorT: 400, paraKgPorT: 520 },
    { nome: 'Milho', deKgPorT: 600, paraKgPorT: 480 },
  ],
};
const INSUMOS = new Map([
  ['Núcleo', 'insumo-nucleo'],
  ['Milho', 'insumo-milho'],
]);

async function comFormulaCriada() {
  const formulas = criarRepositorioDasFormulasEmMemoria();
  const criada = await formulas.criar({
    fazendaId: FAZENDA,
    suplemento: { nome: 'Proteinado 0,1%', tipo: 'proteinado', consumoReferenciaGramas: 340 },
    ingredientes: [
      { insumoFazendaId: 'insumo-nucleo', inclusao: 0.4 },
      { insumoFazendaId: 'insumo-milho', inclusao: 0.6 },
    ],
    lotes: ['lote-1'],
    versaoEsperada: 1,
  });
  if (!criada.ok) throw new Error('a fórmula do cenário não foi criada');
  return { formulas, suplementoId: criada.valor.suplementoId };
}

describe('D-090 · D-308 · a decisão da sugestão de ajuste', () => {
  it('aceita a sugestão e cria a nova versão com o motivo do fechamento', async () => {
    const { formulas, suplementoId } = await comFormulaCriada();
    const decidir = criarDecidirSugestaoDoFechamento({ formulas });

    const resultado = await decidir({
      usuario: CONSULTOR,
      fazendaId: FAZENDA,
      suplementoId,
      decisao: 'aceita',
      versaoEsperada: 2,
      sugestao: SUGESTAO,
      insumoPorNome: INSUMOS,
    });

    expect(resultado).toEqual({ ok: true, valor: { aceita: 'sim', versao: 2 } });
    expect(formulas.versoesDe(suplementoId).at(-1)?.motivo).toBe('ajuste_fechamento');
    expect(
      formulas
        .versoesDe(suplementoId)
        .at(-1)
        ?.ingredientes.map(({ inclusao }) => inclusao),
    ).toEqual([0.52, 0.48]);
  });

  it('recusar a sugestão não grava versão nova', async () => {
    const { formulas, suplementoId } = await comFormulaCriada();
    const decidir = criarDecidirSugestaoDoFechamento({ formulas });

    const resultado = await decidir({
      usuario: CONSULTOR,
      fazendaId: FAZENDA,
      suplementoId,
      decisao: 'recusada',
      versaoEsperada: 2,
      sugestao: SUGESTAO,
      insumoPorNome: INSUMOS,
    });

    expect(resultado).toEqual({ ok: true, valor: { aceita: 'nao', versao: null } });
    expect(formulas.versoesDe(suplementoId)).toHaveLength(1);
  });
});
