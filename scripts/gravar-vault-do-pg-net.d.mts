import type { ExecutorDoImportador } from './importar-app-atual.mjs';

export declare const SEGREDO_DA_URL: string;
export declare const SEGREDO_DA_CHAVE: string;
export declare const SEGREDOS_DO_VAULT: ReadonlyArray<{ nome: string; descricao: string }>;
export declare const SQLSTATE: RegExp;

export function codigoDoErroDoBanco(erro: string | undefined): string | undefined;
export function sqlDoVault(entrada: { url: string; chave: string }): string;

export function conferirEntrada(
  ref: string,
  ambiente?: Record<string, string | undefined>,
):
  | { ok: true; ref: string; url: string; chave: string; erro?: undefined }
  | { ok: false; erro: string };

export function gravarSegredosDoVault(entrada: {
  url: string;
  ambiente?: Record<string, string | undefined>;
  executar?: ExecutorDoImportador;
}):
  | { ok: true; url: string; segredos: string[]; erro?: undefined }
  | { ok: false; erro: string };
