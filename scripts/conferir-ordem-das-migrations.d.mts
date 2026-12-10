export type MigrationVersionada = { arquivo: string; versao: string };

export type ResultadoDaOrdem = {
  ok: boolean;
  erro?: string;
  novas: MigrationVersionada[];
  ultima: MigrationVersionada | undefined;
};

export declare const PASTA_DAS_MIGRATIONS: string;
export declare const RAMO_DE_REFERENCIA: string;

export function versaoDaMigration(arquivo: string): string | undefined;
export function migracoesVersionadas(arquivos: ReadonlyArray<string>): MigrationVersionada[];
export function conferirOrdemDasMigrations(
  daMain: ReadonlyArray<string>,
  doPullRequest: ReadonlyArray<string>,
): ResultadoDaOrdem;
export function arquivosDaReferencia(raiz: string, referencia: string): string[];
