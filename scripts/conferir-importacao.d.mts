import type { ExecutorDoImportador } from './importar-app-atual.mjs';
import type { Conferencia } from './importacao-app-atual/conferir.mjs';

export declare const RELATORIO_PADRAO: string;

export function conferirImportacaoDoAppAtual(entrada: {
  url: string;
  ambiente?: Record<string, string | undefined>;
  executar?: ExecutorDoImportador;
  agora?: Date | string;
}):
  | {
      ok: boolean;
      erro?: string;
      ambiente: string;
      destino: string;
      conferencias: Conferencia[];
      pendencias: { total: number; fazendas: number };
      relatorio: string;
    }
  | { ok: false; erro: string; conferencias?: undefined };
