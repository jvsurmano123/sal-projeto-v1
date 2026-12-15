import type { BuscarNaVercel } from './estado-do-site-na-vercel.mjs';

export declare const LIMITE_DIARIO: number;
export declare const JANELA_MS: number;
export declare const CODIGO_DO_LIMITE: string;

export type ContagemDaCota =
  | { ok: true; usados: number; restantes: number; erro?: undefined }
  | { ok: false; erro: string; usados?: undefined; restantes?: undefined };

export function contarDeploysDoDia(entrada: {
  time: string | undefined;
  token: string | undefined;
  agora?: number;
  buscar?: BuscarNaVercel;
  endereco?: string;
}): Promise<ContagemDaCota>;

export function avaliarCota(resultado: ContagemDaCota, necessarios: number): ContagemDaCota;
