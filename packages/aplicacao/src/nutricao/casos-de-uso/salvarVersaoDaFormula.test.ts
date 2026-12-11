import { describe, expect, it } from 'vitest';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { criarSalvarVersaoDaFormula } from './salvarVersaoDaFormula.ts';
import { criarRepositorioDasFormulasEmMemoria } from '../../testes/repositorioDasFormulasEmMemoria.ts';

const FAZENDA = 'fazenda-boa-vista';
const CONSULTOR: UsuarioParaAutorizar = {
  id: 'bruno',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};
const INSUMOS = [
  { insumoFazendaId: 'insumo-nucleo', inclusao: 0.6 },
  { insumoFazendaId: 'insumo-sal', inclusao: 0.4 },
];

async function comFormulaCriada() {
  const formulas = criarRepositorioDasFormulasEmMemoria();
  const criada = await formulas.criar({
    fazendaId: FAZENDA,
    suplemento: { nome: 'Mineral 80', tipo: 'mineral', consumoReferenciaGramas: 80 },
    ingredientes: INSUMOS,
    lotes: ['lote-1'],
    versaoEsperada: 1,
  });
  if (!criada.ok) throw new Error('a fórmula do cenário não foi criada');
  return { formulas, suplementoId: criada.valor.suplementoId };
}

describe('D-085 · D-722 · salvar uma nova versão da fórmula', () => {
  it('grava a v2 e mantém a v1 no histórico', async () => {
    const { formulas, suplementoId } = await comFormulaCriada();
    const salvar = criarSalvarVersaoDaFormula({ formulas });

    const resultado = await salvar({
      usuario: CONSULTOR,
      fazendaId: FAZENDA,
      suplementoId,
      ingredientes: [{ insumoFazendaId: 'insumo-nucleo', inclusao: 1 }],
      motivo: 'manual',
      versaoEsperada: 2,
    });

    expect(resultado).toMatchObject({ ok: true, valor: { versao: 2 } });
    expect(formulas.versoesDe(suplementoId).map((versao) => versao.numero)).toEqual([1, 2]);
  });

  it('a versão gravada fora de ordem é recusada', async () => {
    const { formulas, suplementoId } = await comFormulaCriada();
    const salvar = criarSalvarVersaoDaFormula({ formulas });

    const resultado = await salvar({
      usuario: CONSULTOR,
      fazendaId: FAZENDA,
      suplementoId,
      ingredientes: INSUMOS,
      motivo: 'manual',
      versaoEsperada: 5,
    });

    expect(resultado).toEqual({ ok: false, erro: { codigo: 'versao_fora_de_ordem', esperada: 2 } });
  });
});
