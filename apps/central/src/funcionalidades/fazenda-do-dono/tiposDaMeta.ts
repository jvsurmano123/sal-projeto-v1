export type OrigemDaMetaDoLote = 'pan' | 'referencia';

export type MetaDoLote = {
  readonly gramasPorCabeca: number;
  readonly origem: OrigemDaMetaDoLote;
};
