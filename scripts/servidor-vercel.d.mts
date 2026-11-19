import type { Server } from 'node:http';
export interface RegraDeHeaders {
  source: string;
  headers: Array<{ key: string; value: string }>;
}
export interface ConfigVercel {
  headers?: RegraDeHeaders[];
  rewrites?: Array<{ source: string; destination: string }>;
}
export function origemParaRegex(source: string): RegExp;
export function headersDoCaminho(config: ConfigVercel, caminho: string): Record<string, string>;
export function resolverRequisicao(
  dist: string,
  config: ConfigVercel,
  caminho: string,
): { status: number; arquivo?: string; headers: Record<string, string> };
export function criarServidor(dist: string, config: ConfigVercel): Server;
