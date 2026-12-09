export type LocalDoCampo = {
  readonly latitude: number;
  readonly longitude: number;
  readonly precisaoEmMetros: number;
};

export type PayloadsDaVisita = {
  readonly visita_aberta: {
    readonly visitaId: string;
    readonly objetivo: string;
    readonly hora: string;
    readonly local: LocalDoCampo;
    readonly em: string;
    readonly kmInicial?: number | undefined;
  };
  readonly roteiro_item: {
    readonly visitaId: string;
    readonly itemId: string;
    readonly situacao: 'ok' | 'atencao' | 'problema';
    readonly fotoRef: string | null;
    readonly em: string;
  };
  readonly observacao: { readonly visitaId: string; readonly texto: string; readonly em: string };
  readonly odometro_inicial: {
    readonly visitaId: string;
    readonly km: number;
    readonly fotoRef: string | null;
    readonly em: string;
  };
  readonly odometro_final: {
    readonly visitaId: string;
    readonly km: number;
    readonly fotoRef: string | null;
    readonly em: string;
  };
  readonly visita_encerrada: {
    readonly visitaId: string;
    readonly local: LocalDoCampo;
    readonly em: string;
    readonly tempoNaFazendaMinutos: number | null;
  };
};
