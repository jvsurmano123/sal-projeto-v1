import { describe, expect, it } from 'vitest';
import type { FormulaLida } from '../formulas.ts';
import type { UsuarioParaAutorizar } from '@central/dominio';
import { criarExcluirFormula } from './excluirFormula.ts';
import { criarRepositorioDasFormulasEmMemoria } from '../../testes/repositorioDasFormulasEmMemoria.ts';

const FAZENDA = 'fazenda-boa-vista';
const CONSULTOR: UsuarioParaAutorizar = {
  id: 'bruno',
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: FAZENDA }],
  equipeMaxima: ['consultor'],
};

function formula(usadoEmPanPublicado: 'sim' | 'nao'): FormulaLida {
  return {
    suplementoId: 'sup-1',
    nome: 'Mineral 80',
    tipo: 'mineral',
    consumoReferenciaGramas: 80,
    usadoEmPanPublicado,
    versoes: [
      {
        numero: 1,
        vigenteDesde: '2026-12-01',
        motivo: 'manual',
        ingredientes: [{ insumoFazendaId: 'insumo-nucleo', nome: 'Núcleo', inclusao: 1 }],
      },
    ],
    lotes: ['lote-1'],
  };
}

describe('D-084 · excluir o suplemento e a fórmula', () => {
  it('exclui quando nenhum PAN publicado usa', async () => {
    const formulas = criarRepositorioDasFormulasEmMemoria([formula('nao')]);
    const excluir = criarExcluirFormula({ formulas });

    expect(await excluir({ usuario: CONSULTOR, fazendaId: FAZENDA, suplementoId: 'sup-1' })).toEqual({ ok: true });
    expect(formulas.atuais()).toEqual([]);
  });

  it('recusa quando algum PAN publicado usa o suplemento', async () => {
    const formulas = criarRepositorioDasFormulasEmMemoria([formula('sim')]);
    const excluir = criarExcluirFormula({ formulas });

    expect(await excluir({ usuario: CONSULTOR, fazendaId: FAZENDA, suplementoId: 'sup-1' })).toEqual({
      ok: false,
      erro: { codigo: 'suplemento_usado_em_pan_publicado' },
    });
    expect(formulas.atuais()).toHaveLength(1);
  });
});
