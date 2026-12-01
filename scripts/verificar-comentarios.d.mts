export type Problema = { linha: number; motivo: string };
export type ProblemaNoArquivo = Problema & { arquivo: string };

export function verificarTexto(caminho: string, texto: string): Problema[];
export function arquivosVerificados(raiz: string): string[];
export function verificarRaiz(raiz: string): ProblemaNoArquivo[];
