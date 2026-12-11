import { describe, it } from 'vitest';
import type { FormulaLida } from '../nutricao/formulas.ts';
import { casosDoContratoDoRepositorioDasFormulas } from './contratoDoRepositorioDasFormulas.ts';
import { criarRepositorioDasFormulasEmMemoria } from './repositorioDasFormulasEmMemoria.ts';

const FAZENDA = 'fazenda-boa-vista';

const FORMULA_DO_PAN: FormulaLida = {
  suplementoId: 'sup-pan',
  nome: 'Mineral do PAN',
  tipo: 'mineral',
  consumoReferenciaGramas: 90,
  usadoEmPanPublicado: 'sim',
  versoes: [
    {
      numero: 1,
      vigenteDesde: '2026-11-01',
      motivo: 'manual',
      ingredientes: [{ insumoFazendaId: 'insumo-nucleo', nome: 'Núcleo', inclusao: 1 }],
    },
  ],
  lotes: ['lote-1'],
};

const CENARIO = {
  fazendaId: FAZENDA,
  insumoIds: ['insumo-nucleo', 'insumo-sal'],
  loteIds: ['lote-1'],
  loteIdsNovos: ['lote-2', 'lote-3'],
  suplementoUsadoEmPan: 'sup-pan',
};

describe('D-084 · contrato do repositório das fórmulas no adaptador em memória', () => {
  for (const caso of casosDoContratoDoRepositorioDasFormulas(
    () => Promise.resolve(criarRepositorioDasFormulasEmMemoria([FORMULA_DO_PAN])),
    CENARIO,
  )) {
    it(caso.nome, caso.verificar);
  }
});
