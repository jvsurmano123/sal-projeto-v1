import type { ExecutorDoImportador } from './importar-app-atual.mjs';
import type { Conexao } from './importacao-app-atual/destino.mjs';

export type MigrationDoNucleo = { arquivo: string; versao: string; nome: string };

export declare const PASTA_DAS_MIGRATIONS: string;
export declare const MIGRATION_DO_NUCLEO: RegExp;
export declare const EXECUCAO_DO_PIPELINE: RegExp;
export declare const RAMO_DE_PRODUCAO: string;
export declare const MODOS: ReadonlyArray<string>;
export declare const APROVACAO_DE_DESTRUTIVAS: string;
export declare const PROJETO_DE_PRODUCAO: string;
export declare const PROJETO_DE_HOMOLOGACAO: string;
export declare const PROJETOS_DO_APP_ANTIGO: ReadonlyArray<string>;
export declare const CONSULTA_DO_HISTORICO: string;
export declare const CONSULTA_DAS_VERSOES: string;

export function migrationsDoNucleo(arquivos: ReadonlyArray<string>): MigrationDoNucleo[];

export function planejarMigrations(
  doNucleo: ReadonlyArray<MigrationDoNucleo>,
  versoesAplicadas: ReadonlyArray<string>,
):
  | { ok: true; pendentes: MigrationDoNucleo[]; jaNoBanco: MigrationDoNucleo[]; erro?: undefined }
  | { ok: false; erro: string; pendentes?: undefined };

export function resolverDestinoDasMigrations(
  url: string,
  ambiente?: Record<string, string | undefined>,
):
  | {
      ok: true;
      ambiente: 'local' | 'homologacao' | 'producao';
      destino: string;
      conexao: Conexao;
      execucao?: string;
      erro?: undefined;
    }
  | { ok: false; erro: string; ambiente?: undefined };

export function sqlDaAplicacao(migracao: MigrationDoNucleo, conteudo: string): string;

export function rodarMigrationsDoNucleo(entrada: {
  url: string;
  ambiente?: Record<string, string | undefined>;
  modo?: string;
  raiz: string;
  executar?: ExecutorDoImportador;
}): {
  ok: boolean;
  erro?: string;
  ambiente?: string;
  destino?: string;
  modo?: string;
  pendentes?: MigrationDoNucleo[];
  aplicadas?: MigrationDoNucleo[];
};
