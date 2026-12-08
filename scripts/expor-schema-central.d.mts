export declare const SCHEMA_DA_CENTRAL: string;
export declare const ENDERECO_DA_GESTAO: string;
export declare const CAMINHO_DA_API: string;

export type RespostaDaApi = { ok: boolean; status: number; json: () => Promise<unknown> };
export type BuscarNaApi = (url: string, init?: Record<string, unknown>) => Promise<RespostaDaApi>;

export function esquemasExpostos(dbSchema: unknown): string[];
export function comOSchemaCentral(esquemas: ReadonlyArray<string>): string[];

export function exporSchemaCentral(entrada: {
  ref: string;
  token: string | undefined;
  buscar?: BuscarNaApi;
  endereco?: string;
}):
  | Promise<{ ok: true; alterado: boolean; esquemas: string[]; erro?: undefined }>
  | Promise<{ ok: false; erro: string; alterado?: undefined }>;
