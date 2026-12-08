export declare const PASTA_DAS_FUNCOES: string;
export declare const PASTA_COMPARTILHADA: string;
export declare const RESPOSTAS_ACEITAS: ReadonlyArray<number>;

export type RespostaDaSonda = { status: number };

export function funcoesPublicadas(raiz: string): string[];

export function sondarFuncoes(entrada: {
  url: string;
  funcoes: ReadonlyArray<string>;
  buscar?: (url: string, init?: Record<string, unknown>) => Promise<RespostaDaSonda>;
}):
  | Promise<{
      ok: boolean;
      resultados: Array<{ nome: string; status: number; ok: boolean }>;
      fora: Array<{ nome: string; status: number; ok: boolean }>;
      erro?: undefined;
    }>
  | Promise<{ ok: false; erro: string; resultados?: undefined; fora?: undefined }>;
