export const LIMITE_ENTRY_KB: number;
export const CHUNKS_PROIBIDOS_NO_INICIO: string[];
export function importsEstaticos(codigo: string): string[];
export function analisarBundle(
  dist: string,
  opcoes?: { limiteEntryKB?: number },
): { entry: string | null; entryKB?: number; grafo: string[]; bytesInicial: number; problemas: string[] };
