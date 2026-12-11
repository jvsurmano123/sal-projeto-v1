import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { criarEscolherLotesDaFormula } from './escolherLotesDaFormula.ts';
import { criarRepositorioDasFormulasEmMemoria } from '../../testes/repositorioDasFormulasEmMemoria.ts';

const FAZENDA = 'fazenda-boa-vista';
const CONSULTOR: UsuarioParaAutorizar = {
  id: 'bruno',
  vinculos: [{ papel: 'consultor_secundario', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};

async function comFormulaCriada() {
  const formulas = criarRepositorioDasFormulasEmMemoria();
  const criada = await formulas.criar({
    fazendaId: FAZENDA,
    suplemento: { nome: 'Mineral 80', tipo: 'mineral', consumoReferenciaGramas: 80 },
    ingredientes: [{ insumoFazendaId: 'insumo-nucleo', inclusao: 1 }],
    lotes: ['lote-1'],
    versaoEsperada: 1,
  });
  if (!criada.ok) throw new Error('a fórmula do cenário não foi criada');
  return { formulas, suplementoId: criada.valor.suplementoId };
}

describe('D-085 · D-308 · escolher os lotes da fórmula', () => {
  it('o consultor troca os lotes que recebem o suplemento', async () => {
    const { formulas, suplementoId } = await comFormulaCriada();
    const escolher = criarEscolherLotesDaFormula({ formulas });

    const resultado = await escolher({
      usuario: CONSULTOR,
      fazendaId: FAZENDA,
      suplementoId,
      lotes: ['lote-2', 'lote-3'],
    });

    expect(resultado.ok).toBe(true);
    expect(formulas.atuais()[0]?.lotes).toEqual(['lote-2', 'lote-3']);
  });

  it('sem lote escolhido a fórmula não fica sem cocho', async () => {
    const { formulas, suplementoId } = await comFormulaCriada();
    const escolher = criarEscolherLotesDaFormula({ formulas });

    expect(await escolher({ usuario: CONSULTOR, fazendaId: FAZENDA, suplementoId, lotes: [] })).toEqual({
      ok: false,
      erro: { codigo: 'sem_lotes' },
    });
  });
});
