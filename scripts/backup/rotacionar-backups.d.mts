export declare const DIARIAS: number;
export declare const MENSAIS: number;
export declare const MARCA_DE_COPIA_COMPLETA: string;
export declare const NOME_DA_COPIA: RegExp;

export type EscolhaDeCopias = {
  diarias: string[];
  mensais: string[];
  manter: string[];
  apagar: string[];
  ignoradas: string[];
};

export function ehNomeDeCopia(nome: string): boolean;
export function escolherCopias(nomes: ReadonlyArray<string>, opcoes?: { diarias?: number; mensais?: number; completas?: ReadonlyArray<string> }): EscolhaDeCopias;
export function rotacionarPasta(pasta: string, opcoes?: { apagar?: boolean }): EscolhaDeCopias;
