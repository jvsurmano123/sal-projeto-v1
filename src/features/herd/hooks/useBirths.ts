import { useMemo, useState, useCallback } from 'react';
import { toast } from 'sonner';
import { useOfflineQueue } from '@/hooks/useOfflineQueue';
import { useTabelaLocal } from '@/hooks/useBancoLocal';
import { useEstadoDoCampo, useSemConexao } from './useEstadoDoCampo';
import { semEscopo } from '../utils/lotesLocais';
import {
  birthService,
  pendingBirthToRecord,
  type PendingBirthPayload,
} from '../services/birthService';
import { lerDiaLocal } from '../utils/dataLocal';
import type { BirthRecord, BirthInput, Profile } from '@/types';

const MONTHS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

export function useBirths(profile: Profile | null) {
  const farmId = profile?.farm_id ?? '';
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Nascimentos do banco local (pacote de campo: últimos 365 dias, com os
  // detalhes por raça e sexo), do mais recente para o mais antigo.
  const { escopo, aguardandoPacote, semDadosLocais, recarregar: refresh } = useEstadoDoCampo(profile);
  const { linhas: nascimentosLocais, carregando: birthsCarregando } = useTabelaLocal('nascimentos', escopo);
  const isOffline = useSemConexao();
  const error: string | null = null;
  const birthsLoading = aguardandoPacote || birthsCarregando;

  const births = useMemo<BirthRecord[]>(
    () =>
      nascimentosLocais
        .map((n) => semEscopo(n) as BirthRecord)
        .sort((a, b) => b.birth_date.localeCompare(a.birth_date)),
    [nascimentosLocais],
  );

  // Merge de nascimentos criados/revertidos offline para exibição imediata
  const pendingOps = useOfflineQueue('birth', farmId || undefined);

  const mergedBirths = useMemo(() => {
    const deleteIds = new Set(
      pendingOps
        .filter((op) => op.action === 'delete')
        .map((op) => op.payload.id as string),
    );
    const upserts = pendingOps
      .filter((op) => op.action === 'upsert' && !deleteIds.has(op.payload.id as string))
      .map((op) => pendingBirthToRecord(op.payload as unknown as PendingBirthPayload));
    const upsertIds = new Set(upserts.map((u) => u.id));
    const base = (births || []).filter((b) => !deleteIds.has(b.id) && !upsertIds.has(b.id));
    return [...base, ...upserts];
  }, [births, pendingOps]);

  const registerBirth = useCallback(async (input: BirthInput) => {
    if (!profile) throw new Error('Usuário não autenticado');
    if (!input.pasture_id) throw new Error('Pasto é obrigatório');
    if (!input.details || input.details.length === 0) throw new Error('Pelo menos uma raça deve ser informada');
    setIsSubmitting(true);
    try {
      const result = await birthService.register(farmId, profile, input);
      if (result.offline) {
        toast.info('Sem conexão: nascimento salvo no aparelho. Ele será enviado quando a conexão voltar.');
      } else if (result.jaProcessado) {
        toast.info('Este nascimento já estava registrado.');
      } else {
        toast.success('Nascimento registrado!');
      }
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao registrar nascimento');
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  }, [farmId, profile, refresh]);

  const revertBirth = useCallback(async (id: string) => {
    setIsSubmitting(true);
    try {
      const result = await birthService.revert(farmId, id);
      if (result.cancelado) toast.info('Nascimento pendente removido antes de ser enviado.');
      else if (result.offline) toast.info('Reversão salva no aparelho. Ela será enviada quando a conexão voltar.');
      else toast.success('Nascimento revertido.');
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao reverter nascimento');
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  }, [farmId, refresh]);

  const birthMonths = useMemo(() => {
    const now = new Date();
    const months: { month: string; year: number; monthLabel: string; total: number; records: BirthRecord[] }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const records = mergedBirths.filter(b => {
        // birth_date é AAAA-MM-DD: lido em UTC, o dia 1º cairia no mês anterior
        const bd = lerDiaLocal(b.birth_date);
        return !!bd && bd.getFullYear() === year && bd.getMonth() === month;
      });
      const total = records.reduce((s, r) => s + r.quantity, 0);
      months.push({ month: `${month + 1}`, year, monthLabel: `${MONTHS[month]} '${String(year).slice(2)}`, total, records });
    }
    return months;
  }, [mergedBirths]);

  const totalBirths = useMemo(() =>
    mergedBirths.reduce((s, r) => s + r.quantity, 0),
  [mergedBirths]
  );

  return {
    births: mergedBirths,
    birthMonths,
    totalBirths,
    loading: birthsLoading || isSubmitting,
    error,
    isOffline,
    semDadosLocais,
    registerBirth,
    revertBirth,
    refresh,
  };
}
