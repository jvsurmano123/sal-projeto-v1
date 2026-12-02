export declare const URL_LOCAL_PADRAO: string;
export declare function urlDoBancoLocal(ambiente: Record<string, string | undefined>): string;
export declare const ARQUIVO_DO_SEED: string;
export declare const SENHA_LOCAL_DO_SEED: string;
export declare const USUARIOS_DO_SEED: ReadonlyArray<{ email: string; perfil: string }>;

export type ConexaoLocal = { host: string; porta: string; usuario: string; senha: string; banco: string };

export type Executor = (
  programa: string,
  argumentos: string[],
  opcoes: { input?: string; env?: Record<string, string | undefined>; stdio?: unknown },
) => { status: number | null };

export function validarUrlLocal(
  url: string,
):
  | { ok: true; destino: string; conexao: ConexaoLocal; erro?: undefined }
  | { ok: false; erro: string; destino?: undefined; conexao?: undefined };

export function semear(
  url: string,
  raiz: string,
  executar?: Executor,
  arquivo?: string,
): { ok: true; destino: string; erro?: undefined } | { ok: false; erro: string; destino?: undefined };

export function conferirLogin(
  apiUrl: string,
  chaveAnonima: string,
  buscar?: (url: string, init: RequestInit) => Promise<{ ok: boolean; status: number }>,
): Promise<{ ok: true; destino: string; erro?: undefined } | { ok: false; erro: string; destino?: undefined }>;
