/**
 * Ações que só funcionam com internet (equipe, convites, fazenda, configurações).
 *
 * Essas ações não entram em fila offline: se o aparelho estiver sem conexão,
 * o usuário recebe "Precisa de internet" na hora, em vez de a ação "sumir".
 */
import { supabase } from './supabase';

/** Resposta padrão das RPCs novas (ver docs/correcoes-revisao-geral/CONTRATO.md, seção 2). */
export interface RespostaRpc {
  success: boolean;
  code?: string;
  message?: string;
  [extra: string]: unknown;
}

/** Erro de negócio devolvido por uma RPC (`success: false`), com o `code` do contrato. */
export class ErroRpc extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'ErroRpc';
    this.code = code;
  }
}

/** Erro lançado quando a ação exige internet e o aparelho está offline. */
export class ErroSemInternet extends Error {
  constructor(acao?: string) {
    super(acao ? `Precisa de internet para ${acao}.` : 'Precisa de internet para fazer isso.');
    this.name = 'ErroSemInternet';
  }
}

export function estaOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

/** Lança `ErroSemInternet` se o aparelho estiver offline. */
export function exigirInternet(acao?: string): void {
  if (!estaOnline()) throw new ErroSemInternet(acao);
}

/**
 * Chama uma RPC que segue o contrato `{ success, code, message }`.
 *
 * - Exige internet antes de chamar.
 * - Erro de transporte/Postgres → `Error` com a mensagem original.
 * - `success: false` → `ErroRpc` com a `message` em pt-BR vinda do servidor.
 */
export async function chamarRpc<T extends RespostaRpc = RespostaRpc>(
  nome: string,
  params: Record<string, unknown>,
  opcoes: { acao?: string; mensagemPadrao?: string } = {},
): Promise<T> {
  exigirInternet(opcoes.acao);

  const { data, error } = await supabase.rpc(nome, params);
  if (error) {
    throw new Error(error.message || opcoes.mensagemPadrao || 'Erro ao falar com o servidor.');
  }

  const resposta = data as T | null;
  if (!resposta || !resposta.success) {
    throw new ErroRpc(
      resposta?.message || opcoes.mensagemPadrao || 'Não foi possível concluir a operação.',
      resposta?.code,
    );
  }
  return resposta;
}

/** Mensagem amigável para mostrar num toast a partir de qualquer erro. */
export function mensagemDeErro(err: unknown, padrao = 'Algo deu errado. Tente novamente.'): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'string' && err) return err;
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string') {
    return (err as { message: string }).message;
  }
  return padrao;
}
