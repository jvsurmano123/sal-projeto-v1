export type LinhaDaFormula = {
  readonly insumoFazendaId: string | null;
  readonly nome: string;
  readonly origem: 'catalogo' | 'estoque';
  readonly kgPorT: number;
};

export type PedidoDeNovoSuplemento = {
  readonly nome: string;
  readonly consumoReferenciaGramas: number;
  readonly lotes: readonly string[];
};
