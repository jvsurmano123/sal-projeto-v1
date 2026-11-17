import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useTabelaLocal } from '@/hooks/useBancoLocal';
import { useEstadoDoCampo } from '@/features/herd/hooks/useEstadoDoCampo';
import { montarMortes, semEscopo } from '@/features/herd/utils/lotesLocais';
import { mortalityService } from '../services/mortalityService';
import type { DeathInput, Lot, Profile } from '../../../types';

interface UseMortalityOptions {
  profile: Profile | null;
}

function mensagemDe(err: unknown, padrao: string): string {
  return err instanceof Error && err.message ? err.message : padrao;
}

/**
 * Histórico de mortes lido do banco local (pacote de campo: últimos 365 dias),
 * com o nome e o pasto do lote juntados a partir dos lotes locais. Registrar
 * vai pela outbox; reverter continua pela RPC. Depois do envio o pacote é
 * baixado de novo e a lista se atualiza sozinha.
 */
export function useMortality({ profile }: UseMortalityOptions) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { escopo, aguardandoPacote, semDadosLocais, recarregar } = useEstadoDoCampo(profile);
  const { linhas: mortesLocais, carregando: mortesCarregando } = useTabelaLocal('mortes', escopo);
  const { linhas: lotesLocais, carregando: lotesCarregando } = useTabelaLocal('lots', escopo);

  const deaths = useMemo(
    () => montarMortes(mortesLocais.map((m) => semEscopo(m)), lotesLocais.map((l) => semEscopo(l) as Lot)),
    [mortesLocais, lotesLocais],
  );

  const loading = aguardandoPacote || mortesCarregando || lotesCarregando;
  const error: string | null = null;

  const registerDeath = async (input: DeathInput): Promise<boolean> => {
    if (!profile?.id || !profile?.farm_id) return false;
    setIsSubmitting(true);
    try {
      const result = await mortalityService.registerDeath(
        profile.farm_id,
        input,
        profile.id,
        profile.full_name,
      );
      // Salva na outbox: a recusa do banco, se vier, aparece em Pendências.
      // Depois do envio, o pacote é baixado de novo e a lista se atualiza.
      if (result.offline) toast.info(result.message);
      else toast.success(result.message);
      return true;
    } catch (err: unknown) {
      // Não salvou no aparelho (outbox cheia, sem espaço…): a mensagem diz o que fazer
      toast.error('Morte não registrada', { description: mensagemDe(err, 'Erro ao registrar morte') });
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const revertDeath = async (deathId: string): Promise<boolean> => {
    if (!profile?.farm_id) return false;
    setIsSubmitting(true);
    try {
      const result = await mortalityService.revertDeath(deathId);
      if (result.success) {
        toast.success('Morte revertida com sucesso!');
        await recarregar();
        return true;
      } else {
        toast.error(result.message);
        return false;
      }
    } catch (err: unknown) {
      toast.error(mensagemDe(err, 'Erro ao reverter morte'));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    deaths,
    loading,
    error,
    /** Sem pacote neste aparelho e sem conseguir baixar. */
    semDadosLocais,
    isSubmitting,
    registerDeath,
    revertDeath,
  };
}
