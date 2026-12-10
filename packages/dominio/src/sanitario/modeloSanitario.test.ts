import { describe, expect, it } from 'vitest';
import {
  aplicarModeloSanitario,
  type ItemDoCalendarioAplicado,
  type ModeloSanitarioPublicado,
} from './modeloSanitario.ts';

const BRUCELOSE: ModeloSanitarioPublicado = {
  id: 'modelo-maxima-1',
  nome: 'Modelo Máxima · sanitário',
  origem: 'Padrão Máxima v1',
  itens: [
    {
      id: 'brucelose',
      procedimento: 'Brucelose (B19)',
      meses: [5, 11],
      produtoId: 'b19',
      obrigatorio: true,
      dose: 2,
      unidadeDose: 'ml',
    },
  ],
};

describe('aplicar modelo sanitário publicado (D-130, D-132, D-353)', () => {
  it('aplica um item por categoria e mês do modelo', () => {
    const aplicado = aplicarModeloSanitario({
      modelo: BRUCELOSE,
      categorias: ['bezerras', 'novilhas'],
      itensAtuais: [],
    });
    expect(aplicado.itens).toEqual([
      { categoriaId: 'bezerras', mes: 5, produtoId: 'b19', dose: 2, unidadeDose: 'ml', obrigatorio: true },
      { categoriaId: 'bezerras', mes: 11, produtoId: 'b19', dose: 2, unidadeDose: 'ml', obrigatorio: true },
      { categoriaId: 'novilhas', mes: 5, produtoId: 'b19', dose: 2, unidadeDose: 'ml', obrigatorio: true },
      { categoriaId: 'novilhas', mes: 11, produtoId: 'b19', dose: 2, unidadeDose: 'ml', obrigatorio: true },
    ]);
    expect(aplicado.semProduto).toEqual([]);
  });

  it('não duplica item que já existe na mesma categoria, mês e produto', () => {
    const existente: ItemDoCalendarioAplicado = {
      categoriaId: 'bezerras',
      mes: 5,
      produtoId: 'b19',
      dose: 1,
      unidadeDose: 'ml',
      obrigatorio: false,
    };
    const aplicado = aplicarModeloSanitario({
      modelo: BRUCELOSE,
      categorias: ['bezerras'],
      itensAtuais: [existente],
    });
    expect(aplicado.itens).toHaveLength(2);
    expect(aplicado.itens[0]).toEqual(existente);
    expect(aplicado.itens[1]).toEqual({
      categoriaId: 'bezerras',
      mes: 11,
      produtoId: 'b19',
      dose: 2,
      unidadeDose: 'ml',
      obrigatorio: true,
    });
  });

  it('preserva os itens que já estavam no rascunho', () => {
    const deOutroProduto: ItemDoCalendarioAplicado = {
      categoriaId: 'garrotes',
      mes: 3,
      produtoId: 'vermifugo',
      dose: 5,
      unidadeDose: 'ml',
      obrigatorio: false,
    };
    const aplicado = aplicarModeloSanitario({
      modelo: BRUCELOSE,
      categorias: ['bezerras'],
      itensAtuais: [deOutroProduto],
    });
    expect(aplicado.itens).toContainEqual(deOutroProduto);
  });

  it('item do modelo sem produto não entra na grade e é devolvido em semProduto', () => {
    const semVinculo: ModeloSanitarioPublicado = {
      ...BRUCELOSE,
      itens: [
        {
          id: 'raiva',
          procedimento: 'Raiva',
          meses: [4],
          produtoId: null,
          obrigatorio: false,
        },
      ],
    };
    const aplicado = aplicarModeloSanitario({ modelo: semVinculo, categorias: ['bezerras'], itensAtuais: [] });
    expect(aplicado.itens).toEqual([]);
    expect(aplicado.semProduto.map((item) => item.id)).toEqual(['raiva']);
  });

  it('campanha obrigatória do modelo entra travada', () => {
    const aplicado = aplicarModeloSanitario({ modelo: BRUCELOSE, categorias: ['bezerras'], itensAtuais: [] });
    expect(aplicado.itens.every((item) => item.obrigatorio)).toBe(true);
  });

  it('sem dose no modelo a célula entra com dose zero e unidade de dose', () => {
    const semDose: ModeloSanitarioPublicado = {
      ...BRUCELOSE,
      itens: [{ id: 'raiva', procedimento: 'Raiva', meses: [4], produtoId: 'raiva', obrigatorio: false }],
    };
    const aplicado = aplicarModeloSanitario({ modelo: semDose, categorias: ['bezerras'], itensAtuais: [] });
    expect(aplicado.itens).toEqual([
      { categoriaId: 'bezerras', mes: 4, produtoId: 'raiva', dose: 0, unidadeDose: 'dose', obrigatorio: false },
    ]);
  });

  it('só aplica nas categorias informadas', () => {
    const aplicado = aplicarModeloSanitario({ modelo: BRUCELOSE, categorias: ['bezerras'], itensAtuais: [] });
    expect(new Set(aplicado.itens.map((item) => item.categoriaId))).toEqual(new Set(['bezerras']));
  });

  it('mês fora do ano não vira célula', () => {
    const foraDoAno: ModeloSanitarioPublicado = {
      ...BRUCELOSE,
      itens: [{ id: 'raiva', procedimento: 'Raiva', meses: [0, 13], produtoId: 'raiva', obrigatorio: false }],
    };
    const aplicado = aplicarModeloSanitario({ modelo: foraDoAno, categorias: ['bezerras'], itensAtuais: [] });
    expect(aplicado.itens).toEqual([]);
  });
});
