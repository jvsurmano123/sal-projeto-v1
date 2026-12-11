import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import type { Database } from '@central/contratos';
import { nucleoReal } from './nucleoReal.ts';

const cliente = createClient<Database, 'central'>('http://127.0.0.1:1', 'chave-publica-de-teste', {
  db: { schema: 'central' },
});

describe('D-910 · ADR 0010 · núcleo real atrás de VITE_FLAG_NUCLEO', () => {
  it('com a flag desligada, nada é ligado ao banco', () => {
    expect(nucleoReal('desligada', cliente)).toBeUndefined();
  });

  it('com a flag ligada, todas as portas do núcleo são reais e toda escrita é comando do servidor', () => {
    const real = nucleoReal('ligada', cliente);

    expect(Object.keys(real?.adaptadores ?? {}).sort()).toEqual([
      'ajustes',
      'forrageiras',
      'importacao',
      'lotacao',
      'padroes',
      'pan',
      'pastagem',
      'planejamento',
      'usuarios',
      'vinculos',
    ]);
    expect(Object.keys(real?.comandos ?? {}).sort()).toEqual([
      'ajustarPadraoDaFazenda',
      'ajustarParametrosDoPasto',
      'ajustarParametrosDoPastoDaImportacao',
      'ajustarPremissasDaFazenda',
      'alterarCadastroDoPasto',
      'cadastrarInsumoDoCatalogo',
      'cadastrarPasto',
      'concluirRevisaoDaImportacao',
      'corrigirCategoriaDoLote',
      'criarRascunhoDoPan',
      'editarCabecasPlanejadas',
      'editarCelulaDoPan',
      'editarForrageiras',
      'editarPadraoDeManejo',
      'inativarPastos',
      'informarPrecoDaEntrada',
      'preencherComUsoAtual',
      'publicarForrageiras',
      'publicarLotacao',
      'publicarPadrao',
      'publicarPan',
      'publicarPlanejamentoForrageiro',
      'publicarProjecaoRebanho',
      'registrarVedacao',
      'salvarDietaPlanejada',
      'salvarGiroDeConfinamento',
      'salvarProjecaoRebanho',
      'salvarRascunhoDoPlanejamentoForrageiro',
      'salvarRecomendacaoDaLotacao',
    ]);
  });
});
