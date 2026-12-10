export type PastoDaFazenda = {
  readonly id: string;
  readonly nome: string;
  readonly retiro: string;
  readonly areaHa: number;
  readonly cabecas: number;
  readonly lotacao: 'ok' | 'warning' | 'danger' | 'vedado' | 'sem_entrega';
  readonly invasoras: number | null;
};

export type PastagemDaFazenda = {
  readonly versaoEntregue: string | null;
  readonly eficienciaPercentual: number;
  readonly pastos: ReadonlyArray<PastoDaFazenda>;
};
