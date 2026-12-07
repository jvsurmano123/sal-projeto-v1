export const LIMITE_INICIAL_KB: number;
export function grafoInicial(dist: string): string[];
export function tamanhoComprimido(dist: string, arquivo: string): number;
export function medirInicial(
  dist: string,
  opcoes?: { limiteKB?: number },
): { arquivos: string[]; kb: number; problemas: string[] };
