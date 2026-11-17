import { useOfflineData } from '@/hooks/useOfflineData';
import { useEscopo } from '@/hooks/useBancoLocal';
import { lerTabela } from '@/lib/bancoLocal';
import { lerRetirosLocais, semEscopo } from '@/lib/gestaoLocal';
import type { Profile, Retiro } from '@/types';

/** Vínculo capataz ↔ retiro, como o join `retiro_capatazes(id, retiro_id, retiros(name))`. */
export interface VinculoRetiroCapataz {
  id: string;
  retiro_id: string;
  retiros: { name: string } | null;
}

export type MembroEquipe = Profile & { retiro_capatazes?: VinculoRetiroCapataz[] };

/**
 * Equipe da fazenda. Online lê do servidor; servidor fora do ar ou offline lê
 * do banco do aparelho (profiles + retiro_capatazes + retiros do pacote).
 */
export function useTeam(profile: Profile | null) {
  const farmId = profile?.farm_id ?? null;
  const escopo = useEscopo(profile);

  const teamQuery = useOfflineData<MembroEquipe>({
    key: farmId ? `team_${farmId}` : 'team_loading',
    tableName: 'profiles',
    select: '*, retiro_capatazes(id, retiro_id, retiros(name))',
    filter: (q) => farmId
      ? q.eq('farm_id', farmId)
      : q.is('id', null),
    dependencies: [farmId, escopo],
    local: {
      escopo,
      ler: async (e) => {
        const [perfis, vinculos, retiros] = await Promise.all([
          lerTabela('profiles', e),
          lerTabela('retiro_capatazes', e),
          lerTabela('retiros', e),
        ]);
        const nomeDoRetiro = new Map(retiros.map((r) => [r.id, r.name]));
        return perfis
          .filter((p) => p.farm_id === farmId)
          .map((p) => ({
            ...(semEscopo(p) as Profile),
            retiro_capatazes: vinculos
              .filter((v) => v.profile_id === p.id)
              .map((v) => ({
                id: v.id,
                retiro_id: v.retiro_id,
                retiros: nomeDoRetiro.has(v.retiro_id) ? { name: nomeDoRetiro.get(v.retiro_id)! } : null,
              })),
          }));
      },
    },
  });

  const retirosQuery = useOfflineData<Retiro>({
    key: farmId ? `retiros_${farmId}` : 'retiros_loading',
    tableName: 'retiros',
    filter: (q) => farmId
      ? q.eq('farm_id', farmId).order('name')
      : q.is('id', null),
    dependencies: [farmId, escopo],
    local: {
      escopo,
      // Equipe é tela de gestão: lista todos os retiros da fazenda (sem filtro de capataz).
      ler: (e) => lerRetirosLocais(e, { farm_id: farmId, role: 'admin' }),
    },
  });

  return {
    team: teamQuery.data,
    teamLoading: teamQuery.loading,
    teamError: teamQuery.error,
    isOffline: teamQuery.isOffline,
    isStale: teamQuery.isStale,
    refreshTeam: teamQuery.refresh,
    retiros: retirosQuery.data,
    /** Equipe lida do banco do aparelho (servidor fora do ar ou offline). */
    dadosDoAparelho: teamQuery.origem === 'local',
    escopo,
  };
}
