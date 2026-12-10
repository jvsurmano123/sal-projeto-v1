export type ExcecaoDeAuditoria = { pacote: string; advisories: string[]; motivo: string };

export type AdvisoryBloqueante = {
  pacote: string;
  severidade: string;
  id: string;
  caminhos: string[];
};

export declare const ARQUIVO_DAS_EXCECOES: string;
export declare const SEVERIDADES_QUE_BLOQUEIAM: string[];

export function excecoesDoTexto(conteudo: string): ExcecaoDeAuditoria[];
export function erroDaAuditoria(relatorio: unknown): string | undefined;
export function advisoriesBloqueantes(
  relatorio: unknown,
  excecoes: ReadonlyArray<ExcecaoDeAuditoria>,
): AdvisoryBloqueante[];
export function excecoesSemUso(relatorio: unknown, excecoes: ReadonlyArray<ExcecaoDeAuditoria>): string[];
