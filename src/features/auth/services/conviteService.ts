/**
 * Convites e criação de fazenda (contrato, seção 5).
 *
 * O vínculo de uma pessoa a uma fazenda só acontece no servidor, pelas RPCs
 * `aceitar_convite` e `criar_fazenda` (ou pelo trigger do cadastro). O app
 * nunca atualiza `profiles.role` / `profiles.farm_id` diretamente.
 */
import { chamarRpc, type RespostaRpc } from '@/lib/acoesOnline';
import type { Profile } from '@/types';

const CHAVE_CONVITE_PENDENTE = 'convite_pendente';
/** Chave do formato antigo (id da fazenda). Não vale mais; só é apagada. */
const CHAVE_CONVITE_LEGADO = 'pending_invite';

/** Monta o link público de convite. */
export function linkDoConvite(token: string, origem: string = window.location.origin): string {
  return `${origem}/convite/${encodeURIComponent(token)}`;
}

/**
 * Aceita o link inteiro (`https://.../convite/<token>`) ou só o token,
 * e devolve o token. Texto vazio → `null`.
 */
export function extrairTokenDoConvite(texto: string): string | null {
  const limpo = texto.trim();
  if (!limpo) return null;
  const marcador = '/convite/';
  const pos = limpo.indexOf(marcador);
  const bruto = pos >= 0 ? limpo.slice(pos + marcador.length) : limpo;
  const token = decodeURIComponent(bruto.split(/[?#/]/)[0] ?? '').trim();
  return token || null;
}

/** Guarda o token para usar depois do cadastro/login. */
export function guardarConvitePendente(token: string): void {
  try {
    localStorage.setItem(CHAVE_CONVITE_PENDENTE, token);
  } catch {
    /* armazenamento indisponível */
  }
}

export function lerConvitePendente(): string | null {
  try {
    return localStorage.getItem(CHAVE_CONVITE_PENDENTE);
  } catch {
    return null;
  }
}

export function esquecerConvitePendente(): void {
  try {
    localStorage.removeItem(CHAVE_CONVITE_PENDENTE);
    localStorage.removeItem(CHAVE_CONVITE_LEGADO);
  } catch {
    /* armazenamento indisponível */
  }
}

/** Texto para `CONVITE_INVALIDO` (expirado, revogado ou já usado). */
export const MENSAGEM_CONVITE_INVALIDO =
  'Este convite não vale mais: ele expirou, foi revogado ou já foi usado. Peça um novo link ao administrador da fazenda ou crie a sua fazenda.';

/** Mensagem para o erro de aceitar um convite. */
export function mensagemErroConvite(err: unknown, padrao: string): string {
  if ((err as { code?: string } | null)?.code === 'CONVITE_INVALIDO') return MENSAGEM_CONVITE_INVALIDO;
  if (err instanceof Error && err.message) return err.message;
  return padrao;
}

export interface RespostaAceitarConvite extends RespostaRpc {
  farm_id?: string;
  role?: Profile['role'];
}

export interface RespostaCriarFazenda extends RespostaRpc {
  farm_id?: string;
}

export const conviteService = {
  /** Vincula a pessoa logada (sem fazenda) à fazenda do convite. */
  async aceitarConvite(token: string): Promise<RespostaAceitarConvite> {
    return chamarRpc<RespostaAceitarConvite>(
      'aceitar_convite',
      { p_token: token },
      { acao: 'aceitar o convite', mensagemPadrao: 'Não foi possível aceitar o convite.' },
    );
  },

  /** Cria uma fazenda e torna a pessoa logada (sem fazenda) admin dela. */
  async criarFazenda(nome: string): Promise<RespostaCriarFazenda> {
    return chamarRpc<RespostaCriarFazenda>(
      'criar_fazenda',
      { p_nome: nome.trim() },
      { acao: 'criar a fazenda', mensagemPadrao: 'Não foi possível criar a fazenda.' },
    );
  },
};
