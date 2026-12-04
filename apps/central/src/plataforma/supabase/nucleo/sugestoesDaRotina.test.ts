import { describe, expect, it } from 'vitest';
import { sugestoesDaRotina, type SugestaoLida } from './sugestoesDaRotina.ts';

const SUGESTAO: SugestaoLida = {
  id: 's1',
  regra: 'distribuicao_repetida',
  titulo: 'Distribuição repetida · Pasto 12 · 28/11',
  descricao: 'Mesmo cocho e mesmo dia lançados 2 vezes.',
  destaque: '2×',
  sugestao: 'Apagar o lançamento repetido',
};

describe('T-264 · sugestões de correção lidas do banco', () => {
  it('traduz a regra e mantém o texto aprovado', () => {
    expect(sugestoesDaRotina([SUGESTAO])).toEqual({
      sugestoes: [
        {
          id: 's1',
          origem: 'regra',
          rotuloDaOrigem: 'Regra · distribuição repetida',
          titulo: SUGESTAO.titulo,
          descricao: SUGESTAO.descricao,
          destaque: '2×',
          sugestaoRotulo: 'Sugestão',
          sugestaoTexto: 'Apagar o lançamento repetido',
          acaoPrincipal: 'Aceitar sugestão',
          acoesSecundarias: ['Está certo', 'Corrigir outro valor'],
        },
      ],
    });
  });

  it('regra desconhecida não inventa rótulo e lista vazia fica vazia', () => {
    expect(sugestoesDaRotina([{ ...SUGESTAO, regra: 'outra' }]).sugestoes[0]?.rotuloDaOrigem).toBe('Regra');
    expect(sugestoesDaRotina([])).toEqual({ sugestoes: [] });
  });
});
