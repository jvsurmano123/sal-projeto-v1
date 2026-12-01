import type { Executor } from './semear-banco.mjs';

export declare const ARQUIVO_DO_SEED_APP_ATUAL: string;
export declare const SENHA_LOCAL_DO_SEED_APP_ATUAL: string;
export declare const USUARIOS_DO_SEED_APP_ATUAL: ReadonlyArray<{ email: string; papel: string; fazenda: string | null }>;

export function semearAppAtual(
  url: string,
  raiz: string,
  executar?: Executor,
): { ok: true; destino: string; erro?: undefined } | { ok: false; erro: string; destino?: undefined };
