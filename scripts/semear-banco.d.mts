export declare const URL_LOCAL_PADRAO: string;
export declare const ARQUIVO_DO_SEED: string;
export declare const SENHA_LOCAL_DO_SEED: string;
export declare const USUARIOS_DO_SEED: ReadonlyArray<{ email: string; perfil: string }>;

export function validarUrlLocal(
  url: string,
): { ok: true; destino: string; erro?: undefined } | { ok: false; erro: string; destino?: undefined };

export function semear(
  url: string,
  raiz: string,
): { ok: true; destino: string; erro?: undefined } | { ok: false; erro: string; destino?: undefined };

export function validarApiLocal(
  url: string,
): { ok: true; destino: string; erro?: undefined } | { ok: false; erro: string; destino?: undefined };

export function conferirLogin(
  apiUrl: string,
  chaveAnonima: string,
  buscar?: (url: string, init: RequestInit) => Promise<{ ok: boolean; status: number }>,
): Promise<{ ok: true; destino: string; erro?: undefined } | { ok: false; erro: string; destino?: undefined }>;
