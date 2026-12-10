import { ehMesDoAno } from '../compartilhado/mesDoAno.ts';
import type { UnidadeDaDoseSanitaria } from './calendarioSanitario.ts';

export type ItemDoModeloSanitarioPublicado = {
  readonly id: string;
  readonly procedimento: string;
  readonly meses: ReadonlyArray<number>;
  readonly produtoId: string | null;
  readonly obrigatorio: boolean;
  readonly dose?: number;
  readonly unidadeDose?: UnidadeDaDoseSanitaria;
};

export type ModeloSanitarioPublicado = {
  readonly id: string;
  readonly nome: string;
  readonly origem: string;
  readonly itens: ReadonlyArray<ItemDoModeloSanitarioPublicado>;
};

export type ItemDoCalendarioAplicado = {
  readonly categoriaId: string;
  readonly mes: number;
  readonly produtoId: string;
  readonly dose: number;
  readonly unidadeDose: UnidadeDaDoseSanitaria;
  readonly obrigatorio: boolean;
};

export type AplicacaoDoModeloSanitario = {
  readonly itens: ReadonlyArray<ItemDoCalendarioAplicado>;
  readonly semProduto: ReadonlyArray<ItemDoModeloSanitarioPublicado>;
};

export type PedidoDeAplicacaoDoModelo = {
  readonly modelo: ModeloSanitarioPublicado;
  readonly categorias: ReadonlyArray<string>;
  readonly itensAtuais: ReadonlyArray<ItemDoCalendarioAplicado>;
};

function chaveDoItem(item: ItemDoCalendarioAplicado): string {
  return `${item.categoriaId}|${String(item.mes)}|${item.produtoId}`;
}

function itensDaCategoria(entrada: {
  readonly item: ItemDoModeloSanitarioPublicado;
  readonly produtoId: string;
  readonly categoriaId: string;
  readonly meses: ReadonlyArray<number>;
}): ItemDoCalendarioAplicado[] {
  return entrada.meses.map((mes) => ({
    categoriaId: entrada.categoriaId,
    mes,
    produtoId: entrada.produtoId,
    dose: entrada.item.dose ?? 0,
    unidadeDose: entrada.item.unidadeDose ?? 'dose',
    obrigatorio: entrada.item.obrigatorio,
  }));
}

export function aplicarModeloSanitario({
  modelo,
  categorias,
  itensAtuais,
}: PedidoDeAplicacaoDoModelo): AplicacaoDoModeloSanitario {
  const itens: ItemDoCalendarioAplicado[] = [...itensAtuais];
  const conhecidos = new Set(itensAtuais.map(chaveDoItem));
  const semProduto: ItemDoModeloSanitarioPublicado[] = [];
  for (const itemDoModelo of modelo.itens) {
    const produtoId = itemDoModelo.produtoId;
    if (produtoId === null) {
      semProduto.push(itemDoModelo);
      continue;
    }
    const meses = itemDoModelo.meses.filter(ehMesDoAno);
    const novos = categorias.flatMap((categoriaId) =>
      itensDaCategoria({ item: itemDoModelo, produtoId, categoriaId, meses }),
    );
    for (const item of novos) {
      const chave = chaveDoItem(item);
      if (conhecidos.has(chave)) continue;
      conhecidos.add(chave);
      itens.push(item);
    }
  }
  return { itens, semProduto };
}
