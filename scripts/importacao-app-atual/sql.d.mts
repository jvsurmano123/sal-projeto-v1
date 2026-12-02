import type { PlanoDaEstrutura } from './planejar-estrutura.mjs';

export declare const VERSAO_DO_IMPORTADOR: string;

export type ExecucaoDaImportacao = { id: string; ambiente: string; executadaPor: string; aprovacao?: string };

export function literal(texto: string): string;
export function consultaDeLeitura(autorEmail: string): string;
export function gravacaoDoPlano(entrada: { plano: PlanoDaEstrutura; execucao: ExecucaoDaImportacao }): string;
export function registroDeFalha(entrada: { execucao: ExecucaoDaImportacao; motivo: string }): string;
