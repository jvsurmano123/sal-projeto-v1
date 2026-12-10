import type { MigrationForaDosPermitidos } from './classificar-comandos.mjs';
import type { MigrationDoNucleo } from './aplicar-migrations-nucleo.mjs';

export declare const RAMO_DE_REFERENCIA: string;

export type ClassificacaoDoPr = {
  novas: MigrationDoNucleo[];
  fora: MigrationForaDosPermitidos[];
};

export function novasDoNucleo(
  daMain: ReadonlyArray<string>,
  doPullRequest: ReadonlyArray<string>,
): MigrationDoNucleo[];

export function classificarNovasDoPr(entrada: {
  raiz: string;
  daMain: ReadonlyArray<string>;
  doPullRequest: ReadonlyArray<string>;
}): ClassificacaoDoPr;

export function linhasDoResumo(entrada: ClassificacaoDoPr): string[];
