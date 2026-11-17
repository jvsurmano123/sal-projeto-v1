/**
 * Retiros e pastos da fazenda lidos do banco local (pacote de campo), para as
 * telas de cadastro (retiros, pastos, importação). `refresh` baixa o pacote de
 * novo depois de gravar no servidor.
 */
import { useMemo } from 'react';
import { useTabelaLocal } from '@/hooks/useBancoLocal';
import { useDadosDoAparelho } from '@/features/field/hooks/useDadosDoAparelho';
import type { Profile, Retiro } from '@/types';
import { pastosDaFazenda, retirosDaFazenda, type PastoComRetiro } from '../lib/leituraLocal';

export function useRetirosEPastosLocais(profile: Profile | null) {
  const { escopo, meta, atualizando, semDadosLocais, refresh } = useDadosDoAparelho(profile);
  const farmId = profile?.farm_id ?? null;
  const role = profile?.role;
  const retiroKey = (profile?.retiro_ids ?? []).join(',');
  const perfilLeitura = useMemo(
    () => ({ role, retiro_ids: retiroKey ? retiroKey.split(',') : [] }),
    [role, retiroKey],
  );

  const retirosLocal = useTabelaLocal('retiros', escopo);
  const pasturesLocal = useTabelaLocal('pastures', escopo);

  const retiros = useMemo<Retiro[]>(
    () => retirosDaFazenda(retirosLocal.linhas, farmId, perfilLeitura),
    [retirosLocal.linhas, farmId, perfilLeitura],
  );
  const pastures = useMemo<PastoComRetiro[]>(
    () => pastosDaFazenda(pasturesLocal.linhas, retirosLocal.linhas, farmId, perfilLeitura),
    [pasturesLocal.linhas, retirosLocal.linhas, farmId, perfilLeitura],
  );

  const baixandoPrimeiroPacote = !meta && atualizando;
  return {
    escopo,
    semDadosLocais,
    retiros,
    pastures,
    retirosLoading: retirosLocal.carregando || baixandoPrimeiroPacote,
    pasturesLoading: pasturesLocal.carregando || retirosLocal.carregando || baixandoPrimeiroPacote,
    refresh,
  };
}
