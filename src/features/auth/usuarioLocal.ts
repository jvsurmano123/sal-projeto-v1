/**
 * Usuário local — quem está logado neste aparelho, guardado SEM expiração.
 *
 * O peão faz login uma vez na sede e trabalha dias sem sinal. O access token
 * do Supabase vence em 1h e, sem rede, o `getSession()` do supabase-js devolve
 * `session: null` (com erro "retryable"). Se o app confiasse só nisso, cairia
 * no `/login`, que exige internet.
 *
 * Por isso guardamos aqui (IndexedDB via idb-keyval, chave `usuario_local`):
 * - `session`: cópia da última sessão válida. Serve para identificar o usuário
 *   e liberar as telas. NÃO é a fonte dos tokens: as requisições usam a
 *   sessão do próprio supabase-js (`sb-<ref>-auth-token` no localStorage);
 * - `perfil`: o último perfil baixado (papel, fazenda, retiros);
 * - `salvoEm`: quando foi gravado (só informativo, nunca expira).
 *
 * Só é apagado no logout de verdade: evento `SIGNED_OUT` do supabase-js ou
 * refresh token recusado pelo servidor (ver `useAuth`). O `limparDadosLocais()`
 * do botão "Sair" faz `clear()` do idb-keyval e também apaga esta chave.
 *
 * Nenhuma função daqui rejeita: falha do IndexedDB vira `null`/no-op.
 */
import { get, del, update } from 'idb-keyval';
import type { Session } from '@supabase/supabase-js';
import type { Profile } from '@/types';

/** Chave do idb-keyval onde o usuário local fica guardado. */
export const CHAVE_USUARIO_LOCAL = 'usuario_local';

export interface UsuarioLocal {
  /** Cópia da última sessão válida (só para identificar o usuário). */
  session: Session;
  /** Último perfil baixado do servidor, ou `null` se ainda não veio. */
  perfil: Profile | null;
  /** Data (ms) da última gravação. */
  salvoEm: number;
}

function ehUsuarioLocalValido(valor: unknown): valor is UsuarioLocal {
  if (!valor || typeof valor !== 'object') return false;
  const v = valor as Partial<UsuarioLocal>;
  return typeof v.session?.user?.id === 'string' && v.session.user.id.length > 0;
}

/** Lê o usuário local. `null` se não houver (ou se o IndexedDB falhar). */
export async function lerUsuarioLocal(): Promise<UsuarioLocal | null> {
  try {
    const valor = await get<UsuarioLocal>(CHAVE_USUARIO_LOCAL);
    if (!ehUsuarioLocalValido(valor)) return null;
    return { ...valor, perfil: valor.perfil ?? null };
  } catch (err) {
    console.warn('[usuarioLocal] Não foi possível ler o usuário local:', err);
    return null;
  }
}

/**
 * Grava a sessão atual.
 *
 * - `perfil` omitido: mantém o perfil já guardado se for do mesmo usuário
 *   (outro usuário → perfil volta a `null`).
 * - `perfil` informado (inclusive `null`): substitui.
 */
export async function salvarUsuarioLocal(
  session: Session,
  perfil?: Profile | null,
): Promise<void> {
  try {
    await update<UsuarioLocal>(CHAVE_USUARIO_LOCAL, (atual) => {
      const mesmoUsuario = ehUsuarioLocalValido(atual) && atual.session.user.id === session.user.id;
      const perfilFinal =
        perfil !== undefined ? perfil : mesmoUsuario ? (atual.perfil ?? null) : null;
      return { session, perfil: perfilFinal, salvoEm: Date.now() };
    });
  } catch (err) {
    console.warn('[usuarioLocal] Não foi possível salvar o usuário local:', err);
  }
}

/**
 * Atualiza só o perfil. Não faz nada se não houver usuário local ou se o
 * perfil for de outro usuário (ex.: resposta que chegou depois do logout).
 */
export async function atualizarPerfilLocal(perfil: Profile): Promise<void> {
  try {
    await update<UsuarioLocal | undefined>(CHAVE_USUARIO_LOCAL, (atual) => {
      if (!ehUsuarioLocalValido(atual) || atual.session.user.id !== perfil.id) return atual;
      return { ...atual, perfil, salvoEm: Date.now() };
    });
  } catch (err) {
    console.warn('[usuarioLocal] Não foi possível atualizar o perfil local:', err);
  }
}

/** Apaga o usuário local (logout). */
export async function apagarUsuarioLocal(): Promise<void> {
  try {
    await del(CHAVE_USUARIO_LOCAL);
  } catch (err) {
    console.warn('[usuarioLocal] Não foi possível apagar o usuário local:', err);
  }
}
