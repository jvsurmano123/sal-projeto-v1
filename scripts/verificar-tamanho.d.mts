export const LIMITE_INICIAL_KB: number;
export function entradasDoIndex(dist: string): string[] | null;
export function grafoInicial(dist: string, entradas: string[]): string[];
export function tamanhoComprimido(dist: string, arquivo: string): number;
export function medirInicial(
  dist: string,
  opcoes?: { limiteKB?: number },
): { arquivos: string[]; kb: number; problemas: string[] };
