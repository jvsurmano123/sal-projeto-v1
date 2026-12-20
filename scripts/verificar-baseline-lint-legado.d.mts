export type MensagemDoEslint = { severity: number; ruleId: string | null };
export type ResultadoDoEslint = { filePath: string; messages: MensagemDoEslint[] };
export type RegressaoDoLint = { chave: string; esperado: number; atual: number };

export declare const LIMITE_DE_ERROS: number;
export function contarErrosPorArquivoERegra(
  resultados: ReadonlyArray<ResultadoDoEslint>,
  base?: string,
): Record<string, number>;
export function compararComBaseline(
  atual: Record<string, number>,
  baseline: Record<string, number>,
  limite?: number,
): { ok: boolean; total: number; regressoes: RegressaoDoLint[] };
export function lerResultadoDoEslint(saida: string): ResultadoDoEslint[];
