export type ItemDoExtratoDeDespesas = {
  readonly id: string;
  readonly data: string;
  readonly visita: string;
  readonly tipo: string;
  readonly valor: number;
  readonly fotoUrl: string | null;
};

export type ExtratoDeDespesas = {
  readonly cliente: string;
  readonly competencia: string;
  readonly competenciaIso: string;
  readonly itens: ReadonlyArray<ItemDoExtratoDeDespesas>;
  readonly total: number;
  readonly documentoUrl: string | null;
};
