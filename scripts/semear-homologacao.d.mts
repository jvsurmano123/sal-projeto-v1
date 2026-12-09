export declare const HOMOLOGACAO_REF: string;
export declare const REFS_RECUSADOS: ReadonlyArray<string>;
export declare const SEMENTE: string;
export declare const URL_LOCAL_PADRAO: string;
export declare const PESSOAS: ReadonlyArray<readonly [string, string]>;
export declare const CONTAGENS: ReadonlyArray<string>;
export declare const SQL_DAS_CONTAGENS: string;

export type Executor = (
  programa: string,
  argumentos: string[],
  opcoes: { input?: string; env?: Record<string, string | undefined>; stdio?: unknown; encoding?: string },
) => { status: number | null; stdout?: string | Buffer; error?: unknown };

export type Destino =
  | { ok: true; destino: string; erro?: undefined }
  | { ok: false; erro: string; destino?: undefined };

export declare function urlDoBancoLocal(ambiente: Record<string, string | undefined>): string;
export declare function validarDestino(url: string): Destino;
export declare function validarApiDaSemente(apiUrl: string, destino: string): Destino;
export declare function validarChaveSecreta(chave: string): Destino;
export declare function validarSenha(senha: string | undefined): Destino;
export declare function executarSql(url: string, sql: string, executar?: Executor): Destino & { saida?: string };
export declare function lerContagens(url: string, executar?: Executor): Destino & { contagens?: Record<string, number> };
export declare function garantirContas(
  apiUrl: string,
  chave: string,
  senha: string,
  buscar?: (url: string, init: RequestInit) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>,
): Promise<Destino>;
export declare function idsDasContas(
  url: string,
  executar?: Executor,
): Destino & { contas?: ReadonlyArray<{ email: string; id: string }> };
export declare function montarSemente(contas: ReadonlyArray<{ email: string; id: string }>, corpoDoArquivo: string): string;
