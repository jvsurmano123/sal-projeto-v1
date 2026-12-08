export declare const ENDERECO_DA_VERCEL: string;
export declare const ESPERA_MAXIMA_MS: number;

export type RespostaDaVercel = { ok: boolean; status: number; json: () => Promise<unknown> };
export type BuscarNaVercel = (url: string, init?: Record<string, unknown>) => Promise<RespostaDaVercel>;

export function lerProjeto(entrada: {
  projeto: string | undefined;
  time: string | undefined;
  token: string | undefined;
  buscar?: BuscarNaVercel;
  endereco?: string;
}): Promise<{ ok: true; pausado: boolean; erro?: undefined } | { ok: false; erro: string; pausado?: undefined }>;
