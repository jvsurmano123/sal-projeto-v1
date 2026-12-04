import { describe, expect, it } from 'vitest';
import { precosDoConteudo } from './precosDoDocumento.ts';

describe('T-252 · tabela de preços gravada como documento do cliente', () => {
  it('lê o preço atual e o histórico da última versão publicada', () => {
    const [preco] = precosDoConteudo({
      precos: [
        {
          id: 'insumo-1',
          insumo: 'Núcleo Máxima Seca 80',
          unidade: 't',
          preco: 4180,
          tabelaMaxima: 4250,
          valeDesdeIso: '2026-11-01',
          fornecedor: 'Máxima',
          historico: [{ valeDesde: '01/11/2026', preco: 4180, fornecedor: 'Máxima' }],
        },
      ],
    });
    expect(preco?.insumo).toBe('Núcleo Máxima Seca 80');
    expect(preco?.preco).toBe(4180);
    expect(preco?.historico).toHaveLength(1);
  });

  it('descarta item sem id, nome, preço ou data de vigência', () => {
    expect(precosDoConteudo({ precos: [{ id: 'x' }, { preco: 10 }] })).toEqual([]);
    expect(precosDoConteudo(null)).toEqual([]);
  });
});
