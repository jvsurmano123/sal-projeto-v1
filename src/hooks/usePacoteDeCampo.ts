/**
 * Hooks do pacote de campo.
 *
 * - `usePacoteDeCampo(profile)`: meta do pacote do escopo (re-renderiza quando
 *   chega pacote novo), se há download em andamento, o último resultado e
 *   `atualizar()` para o botão "Atualizar agora". O estado do download é
 *   compartilhado entre todos os componentes (store de módulo em
 *   `src/lib/pacoteDeCampo.ts`), inclusive os disparados pelos gatilhos
 *   automáticos.
 * - `usePacoteDeCampoAutomatico(profile)`: liga os gatilhos (abertura, rede
 *   voltando, app visível, filas sincronizadas). Usar UMA vez, no App.
 */
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import {
  assinarEstadoDaAtualizacao,
  atualizarPacoteDeCampo,
  estadoDaAtualizacao,
  iniciarAtualizacaoAutomatica,
  type ResultadoAtualizacao,
} from '@/lib/pacoteDeCampo';
import type { MetaEscopo, PerfilDoPacote } from '@/lib/bancoLocal';
import { useEscopo, useMetaPacote } from '@/hooks/useBancoLocal';
import type { Profile } from '@/types';

type PerfilMinimo = Pick<Profile, 'id' | 'farm_id'>;

export function usePacoteDeCampo(profile: PerfilMinimo | null): {
  escopo: string | null;
  meta: MetaEscopo | undefined;
  carregandoMeta: boolean;
  atualizando: boolean;
  ultimoResultado: ResultadoAtualizacao | null;
  atualizar: (opcoes?: { forcar?: boolean }) => Promise<ResultadoAtualizacao>;
} {
  const escopo = useEscopo(profile);
  const { meta, carregando } = useMetaPacote(escopo);
  const obterEstado = useCallback(() => estadoDaAtualizacao(escopo), [escopo]);
  const estado = useSyncExternalStore(assinarEstadoDaAtualizacao, obterEstado, obterEstado);

  const farmId = profile?.farm_id ?? null;
  const userId = profile?.id ?? null;
  const atualizar = useCallback(
    (opcoes?: { forcar?: boolean }): Promise<ResultadoAtualizacao> => {
      if (!farmId || !userId) return Promise.resolve({ ok: false, motivo: 'sem-sessao' });
      return atualizarPacoteDeCampo({ farmId, userId }, opcoes);
    },
    [farmId, userId],
  );

  return {
    escopo,
    meta,
    carregandoMeta: carregando,
    atualizando: estado.atualizando,
    ultimoResultado: estado.ultimoResultado,
    atualizar,
  };
}

/** Perfil para a migração do cache antigo, quando o objeto recebido é um `Profile` completo. */
function perfilParaMigracao(profile: PerfilMinimo & Partial<Profile>): PerfilDoPacote | undefined {
  if (!profile.farm_id || !profile.role) return undefined;
  return {
    id: profile.id,
    farm_id: profile.farm_id,
    role: profile.role,
    full_name: profile.full_name ?? null,
    retiro_ids: Array.isArray(profile.retiro_ids) ? profile.retiro_ids : [],
  };
}

export function usePacoteDeCampoAutomatico(profile: PerfilMinimo | null): void {
  const farmId = profile?.farm_id ?? null;
  const userId = profile?.id ?? null;
  // O perfil completo só é usado na migração (uma vez); não reinicia os gatilhos.
  const completo = profile as (PerfilMinimo & Partial<Profile>) | null;
  const role = completo?.role;

  useEffect(() => {
    if (!farmId || !userId || !completo) return;
    return iniciarAtualizacaoAutomatica({ farmId, userId, perfil: perfilParaMigracao(completo) });
    // Reinicia só ao trocar de usuário, fazenda ou papel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [farmId, userId, role]);
}
