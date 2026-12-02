import type { PlanoDaEstrutura } from './planejar-estrutura.mjs';
import type { PlanoDosLotes } from './planejar-lotes.mjs';
import type { PlanoDaNutricao } from './planejar-nutricao.mjs';
import type { PlanoDaEquipe } from './planejar-equipe.mjs';

export type PlanoDaImportacao = Omit<PlanoDaEstrutura, 'foraDaImportacao'> &
  Omit<PlanoDosLotes, 'dePara' | 'foraDaImportacao'> &
  Omit<PlanoDaNutricao, 'dePara' | 'foraDaImportacao'> &
  Omit<PlanoDaEquipe, 'dePara'> & {
    foraDaImportacao: PlanoDaEstrutura['foraDaImportacao'] &
      PlanoDosLotes['foraDaImportacao'] &
      PlanoDaNutricao['foraDaImportacao'];
  };

export declare const VERSAO_DO_IMPORTADOR: string;

export type ExecucaoDaImportacao = { id: string; ambiente: string; executadaPor: string; aprovacao?: string };

export function literal(texto: string): string;
export function consultaDeLeitura(autorEmail: string): string;
export function gravacaoDoPlano(entrada: { plano: PlanoDaImportacao; execucao: ExecucaoDaImportacao }): string;
export function registroDeFalha(entrada: { execucao: ExecucaoDaImportacao; motivo: string }): string;
