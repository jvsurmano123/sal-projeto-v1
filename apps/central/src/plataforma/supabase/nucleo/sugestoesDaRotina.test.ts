import { describe, expect, it } from 'vitest';
import { sugestoesDaRotina, type SugestaoLida } from './sugestoesDaRotina.ts';

const SUGESTAO: SugestaoLida = {
  id: 's1',
  regra: 'distribuicao_repetida',
  titulo: 'Distribuição repetida · Pasto 12 · 28/11',
  descricao: 'Mesmo cocho e mesmo dia lançados 2 vezes.',
  destaque: '2×',
  sugestao: 'Apagar o lançamento repetido',
  situacao: 'aberta',
  motivo: null,
};

describe('D-1029 · T-264 · marcas e sugestões do consultor lidas do banco', () => {
  it('a marca da distribuição repetida vira sugestão de anular, sem pedir valor', () => {
    expect(sugestoesDaRotina([SUGESTAO]).sugestoes[0]).toEqual({
      id: 's1',
      origem: 'regra',
      rotuloDaOrigem: 'Regra · distribuição repetida',
      titulo: SUGESTAO.titulo,
      descricao: SUGESTAO.descricao,
      destaque: '2×',
      sugestaoRotulo: 'Marca da regra',
      sugestaoTexto: 'Apagar o lançamento repetido',
      acaoPrincipal: 'Sugerir anular o repetido',
      acoesSecundarias: ['Descartar'],
      situacao: 'aberta',
      pedeValor: 'nao',
      motivoDaFazenda: null,
    });
  });

  it('a marca fora da faixa pede o valor; a enviada aguarda e a recusada mostra o motivo da fazenda', () => {
    const [aberta, enviada, recusada] = sugestoesDaRotina([
      { ...SUGESTAO, regra: 'fora_da_faixa' },
      { ...SUGESTAO, regra: 'marcada_pelo_consultor', situacao: 'sugerida' },
      { ...SUGESTAO, regra: 'salto_no_historico', situacao: 'recusada', motivo: 'o lote recebeu reforço' },
    ]).sugestoes;
    expect(aberta).toMatchObject({ acaoPrincipal: 'Sugerir correção', pedeValor: 'sim' });
    expect(enviada).toMatchObject({ situacao: 'sugerida', acaoPrincipal: '', acoesSecundarias: [] });
    expect(recusada).toMatchObject({
      situacao: 'recusada',
      rotuloDaOrigem: 'Regra · salto no histórico',
      motivoDaFazenda: 'o lote recebeu reforço',
    });
  });

  it('as distribuições aceitas viram a lista para marcar à mão', () => {
    expect(
      sugestoesDaRotina([], [{ id: 'e1', dia_fato: '2026-12-08', payload: { sacos: 12 } }]).lancamentosParaMarcar,
    ).toEqual([{ id: 'e1', rotulo: 'Distribuição de 08/12 · 12 sacos' }]);
  });

  it('regra desconhecida não inventa rótulo e lista vazia fica vazia', () => {
    expect(sugestoesDaRotina([{ ...SUGESTAO, regra: 'outra' }]).sugestoes[0]?.rotuloDaOrigem).toBe('Regra');
    expect(sugestoesDaRotina([])).toEqual({ sugestoes: [], lancamentosParaMarcar: [] });
  });
});
