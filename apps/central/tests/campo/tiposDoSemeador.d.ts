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

declare global {
  interface Window {
    prepararSemeadorDoCampo?: () => Promise<ResultadoDoSemeioDoCampo>;
    semearCampoDeTeste?: (opcoes: SemeioDoCampo) => Promise<ResultadoDoSemeioDoCampo>;
  }
}
