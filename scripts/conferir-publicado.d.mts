export type TipoDeDiferenca =
  | 'funcao_sobrando'
  | 'funcao_faltando'
  | 'funcao_com_login_diferente'
  | 'pasta_sobrando'
  | 'pasta_faltando'
  | 'pasta_com_acesso_diferente';

export type Diferenca = { tipo: TipoDeDiferenca; nome: string };
export type Retrato = { funcoes: Map<string, boolean>; pastas: Map<string, boolean> };
export type RespostaDaGestao = { ok: boolean; status: number; json(): Promise<unknown> };

export declare const ESPERA_MAXIMA_MS: number;
export declare const FUNCOES_SEM_LOGIN: Readonly<Record<string, string>>;
export declare const TIPOS_DE_DIFERENCA: Readonly<Record<TipoDeDiferenca, string>>;

export function funcoesSemLoginNoConfig(toml: string): string[];
export function pastasNasMigrations(textos: ReadonlyArray<string>): Map<string, boolean>;
export function declaradoNoRepositorio(raiz: string): Retrato;
export function compararPublicado(declarado: Retrato, publicado: Retrato): Diferenca[];
export function lerPublicado(entrada: {
  ref: string;
  token: string | undefined;
  buscar?: (url: string, init?: Record<string, unknown>) => Promise<RespostaDaGestao>;
  endereco?: string;
}): Promise<Retrato>;
export function totaisPorTipo(diferencas: ReadonlyArray<Diferenca>): string[];
