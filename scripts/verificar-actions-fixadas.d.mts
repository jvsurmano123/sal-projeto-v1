export type ProblemaDeAction = { arquivo: string; linha: number; referencia: string; motivo: string };

export declare const PASTA_DOS_WORKFLOWS: string;
export declare const PASTA_DAS_ACOES: string;
export declare const SHA_DO_COMMIT: RegExp;
export declare const DIGEST_DA_IMAGEM: RegExp;
export declare const TAG_LEGIVEL: RegExp;

export function problemasNoTexto(conteudo: string, arquivo: string): ProblemaDeAction[];
export function arquivosDeActions(raiz: string): string[];
export function verificarRaiz(raiz: string): ProblemaDeAction[];
