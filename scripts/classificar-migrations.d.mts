import type { ExecutorDoImportador } from './importar-app-atual.mjs';
import type { MigrationForaDosPermitidos } from './classificar-comandos.mjs';
import type { MigrationDoNucleo } from './aplicar-migrations-nucleo.mjs';

export function classificarPendentes(entrada: {
  url: string;
  ambiente?: Record<string, string | undefined>;
  raiz: string;
  executar?: ExecutorDoImportador;
}):
  | {
      ok: true;
      ambiente: string;
      pendentes: MigrationDoNucleo[];
      fora: MigrationForaDosPermitidos[];
    }
  | { ok: false; erro: string; ambiente?: undefined };
