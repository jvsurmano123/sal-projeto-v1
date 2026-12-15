export type SemeioDoCampo = {
  readonly fazendaId: string;
  readonly dia: string;
  readonly quantidade: number;
  readonly inicio: number;
};

export type ResultadoDoSemeioDoCampo = {
  readonly ok: boolean;
  readonly ids: ReadonlyArray<string>;
  readonly motivo?: string;
};

export type FatoDeTeste = { readonly tipo: string; readonly payload: Readonly<Record<string, unknown>> };

export type LancamentoDeTeste = { readonly fazendaId: string; readonly dia: string; readonly fato: FatoDeTeste };

export type DadosDoConflito = {
  readonly loteId: string;
  readonly loteNome: string;
  readonly causaId: string;
  readonly pastoDestinoId: string;
  readonly morte: { readonly composicaoId: string; readonly cabecas: number };
  readonly transferencia: { readonly composicaoId: string; readonly cabecas: number };
};

export type DadosDaCompra = {
  readonly loteId: string;
  readonly pastoId: string;
  readonly linha: {
    readonly categoriaId: string;
    readonly sexo: string;
    readonly era: string;
    readonly racaId: string | null;
    readonly racaFazendaId: string | null;
  };
};

export type ResultadoDaDuplicacao = { readonly ok: boolean; readonly ids: ReadonlyArray<string> };

declare global {
  interface Window {
    prepararSemeadorDoCampo?: () => Promise<ResultadoDoSemeioDoCampo>;
    semearCampoDeTeste?: (opcoes: SemeioDoCampo) => Promise<ResultadoDoSemeioDoCampo>;
    lancarFatoDeTeste?: (opcoes: LancamentoDeTeste) => Promise<ResultadoDoSemeioDoCampo>;
    lerDadosDoConflito?: (fazendaId: string) => Promise<DadosDoConflito | null>;
    lerDadosDaCompra?: (fazendaId: string) => Promise<DadosDaCompra | null>;
    duplicarFilaDoAparelho?: (quantidade: number) => Promise<ResultadoDaDuplicacao>;
    marcarPayloadAntigoNoAparelho?: (id: string, versao: number) => Promise<boolean>;
    contarPendentesDoAparelho?: (fazendaId: string) => Promise<number>;
  }
}
