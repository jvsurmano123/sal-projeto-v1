import type { ExecutorDoImportador } from './importar-app-atual.mjs';

export type Conferencia = { nome: string; tabela: string; contagem: string; motivo: string };

export type ResultadoDaConferencia = {
  nome: string;
  ok: boolean;
  contagem?: number;
  tabelaExiste?: boolean;
  erro?: string;
};

export declare const CONFERENCIAS: ReadonlyArray<Conferencia>;

export function sqlDaTabela(tabela: string): string;
export function sqlDaContagem(contagem: string): string;

export function conferirAntesDaProducao(entrada: {
  url: string;
  ambiente?: Record<string, string | undefined>;
  executar?: ExecutorDoImportador;
}): {
  ok: boolean;
  ambiente?: string;
  erro?: string;
  resultados: ResultadoDaConferencia[];
};
