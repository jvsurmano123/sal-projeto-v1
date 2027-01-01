export declare const TAMANHO_DA_PAGINA: number;
export declare const MARGEM_EM_HORAS: number;
export declare const DIAS_DA_COPIA_COMPLETA: ReadonlyArray<number>;
export declare const FUSO_DA_COPIA: string;

export type ItemDoStorage = {
  name: string;
  id?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
  metadata?: { size?: number } | null;
};

export type ClienteDoStorage = {
  listarBuckets(): Promise<Array<{ id: string; public?: boolean }>>;
  listar(bucket: string, prefixo: string, deslocamento: number, limite: number): Promise<ItemDoStorage[]>;
  baixar(bucket: string, nome: string): Promise<ReadableStream<Uint8Array>>;
};

export type TotaisDaCopia = {
  completa: boolean;
  buckets: number;
  publicos: number;
  objetos: number;
  copiados: number;
  bytes: number;
};

export function diaDoMes(agora: Date, fuso?: string): number;
export function copiaCompleta(entrada: { agora: Date; pedida?: boolean }): boolean;
export function inicioDaJanela(agora: Date, fuso?: string): Date;
export function momentoDoObjeto(objeto: ItemDoStorage): Date | null;
export function precisaCopiar(objeto: ItemDoStorage, entrada: { completa: boolean; desde: Date }): boolean;
export function caminhoSeguro(base: string, ...partes: string[]): string;
export function listarObjetos(
  cliente: ClienteDoStorage,
  bucket: string,
  prefixo?: string,
): Promise<Array<{ nome: string; tamanho: number; atualizado_em: string | null; origem: ItemDoStorage }>>;
export function copiarStorage(entrada: {
  cliente: ClienteDoStorage;
  destino: string;
  agora?: Date;
  completaPedida?: boolean;
}): Promise<TotaisDaCopia>;
export function clienteHttpDoStorage(entrada: {
  url: string;
  chave: string;
  buscar?: (url: string, init?: Record<string, unknown>) => Promise<Response>;
}): ClienteDoStorage;
export function formatarTotais(totais: TotaisDaCopia): string;
