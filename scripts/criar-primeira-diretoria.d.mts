import type { ExecutorDoImportador } from './importar-app-atual.mjs';

export declare const PAPEL_DA_PRIMEIRA_DIRETORIA: string;
export declare const MENSAGEM_DE_SUCESSO: string;
export declare const TAMANHO_MAXIMO_DO_NOME: number;

export type RespostaDaApi = { ok: boolean; status: number; text(): Promise<string> };
export type Buscar = (url: string, init: RequestInit) => Promise<RespostaDaApi>;

export declare function validarPedido(pedido: {
  email: string | undefined;
  nome: string | undefined;
}): { ok: true; email: string; nome: string; erro?: undefined } | { ok: false; erro: string };

export declare function sqlDaConferencia(email: string): string;

export declare function sqlDaGravacao(dados: { usuarioId: string; nome: string; email: string }): string;

export declare function lerPedidoDoEvento(
  caminho: string,
  ler?: (caminho: string, codificacao: 'utf8') => string,
): { email: string | undefined; nome: string | undefined };

export declare function linhasDeMascara(pedido: { email: string | undefined; nome: string | undefined }): string[];

export declare function criarPrimeiraDiretoria(entrada: {
  url: string | undefined;
  ambiente?: Record<string, string | undefined>;
  email: string | undefined;
  nome: string | undefined;
  chave: string | undefined;
  executar?: ExecutorDoImportador;
  buscar?: Buscar;
}): Promise<{ ok: true; emailEnviado: boolean; erro?: undefined } | { ok: false; erro: string; emailEnviado?: undefined }>;
