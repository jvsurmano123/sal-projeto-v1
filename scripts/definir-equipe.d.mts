import type { ExecutorDoImportador } from './importar-app-atual.mjs';

export type PapelDaLista = 'gestor' | 'diretoria' | 'diretoria_tecnica';

export declare const PAPEIS_DA_LISTA: PapelDaLista[];

export type ItemDaLista = { posicao: number; email: string; papel: PapelDaLista; regiao: string | null };

export type PessoaLida = {
  posicao: number;
  logins: number;
  usuarioId: string | null;
  nome: string | null;
  usuarioTipo: 'maxima' | 'fazenda' | null;
  usuarioAtivo: boolean | null;
  emailEmUsoPorOutro: boolean;
  regiaoExistente: string | null;
};

export type LinhaDaEquipe = {
  equipeId: string;
  usuarioId: string;
  nome: string | null;
  email: string;
  papel: PapelDaLista;
  regiao: string | null;
};

export type PlanoDaEquipeDefinida =
  | { ok: true; regioesNovas: { id: string; nome: string }[]; linhas: LinhaDaEquipe[]; erros?: undefined }
  | { ok: false; erros: string[] };

export function validarListaDaEquipe(
  lista: unknown,
): { ok: true; itens: ItemDaLista[]; erros?: undefined } | { ok: false; erros: string[]; itens?: undefined };
export function consultaDaEquipe(itens: ItemDaLista[]): string;
export function planejarEquipeDefinida(entrada: {
  itens: ItemDaLista[];
  pessoas: PessoaLida[];
  gerarId: (chave: string) => string;
}): PlanoDaEquipeDefinida;
export function gravacaoDaEquipe(plano: { regioesNovas: { id: string; nome: string }[]; linhas: LinhaDaEquipe[] }): string;
export function definirEquipe(entrada: {
  url: string;
  lista: unknown;
  ambiente?: Record<string, string | undefined>;
  executar?: ExecutorDoImportador;
  gerarId?: (chave: string) => string;
}):
  | { ok: true; ambiente: string; destino: string; naLista: number; contagens: Record<string, number>; erro?: undefined }
  | { ok: false; erro: string };
export function lerListaDaEquipe(
  caminho: string | undefined,
  ler?: (caminho: string, codificacao: 'utf8') => string,
): { ok: true; lista: unknown; erro?: undefined } | { ok: false; erro: string; lista?: undefined };
