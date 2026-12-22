export type ItemNoAparelho = {
  readonly id: string;
  readonly autorId: string;
  readonly situacao: string;
  readonly erro: string | null;
  readonly alturaCm: number | null;
};

export type FotoGuardadaNoAparelho = {
  readonly id: string;
  readonly eventoId: string;
  readonly situacao: string;
  readonly erro: string | null;
  readonly bytes: number;
};

export type AparelhoLido = {
  readonly itens: ReadonlyArray<ItemNoAparelho>;
  readonly fotos: ReadonlyArray<FotoGuardadaNoAparelho>;
};

export type EstadosParaCapturar = {
  readonly fazendaId: string;
  readonly retiroId: string;
  readonly dia: string;
  readonly vespera: string;
  readonly instante: string;
  readonly outraPessoa: { readonly id: string; readonly nome: string };
};

export type CochoSemeado = { readonly cochoId: string; readonly loteId: string };

declare global {
  interface Window {
    lerAparelhoDoCampo?: () => Promise<AparelhoLido>;
    desenharFotosDeTeste?: (quantidade: number) => ReadonlyArray<string>;
    semearEstadosParaCapturar?: (estados: EstadosParaCapturar) => Promise<CochoSemeado | null>;
  }
}
