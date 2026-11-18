import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useTabelaLocal } from '@/hooks/useBancoLocal';
import { useEstadoDoCampo } from '@/features/herd/hooks/useEstadoDoCampo';
import { montarMortes, semEscopo } from '@/features/herd/utils/lotesLocais';
import { assinarPendencias } from '@/lib/outbox';
import {
  mortalityService,
  mortesPendentes,
  pendingDeathToRecord,
  acharMortePendenteIgual,
  type MortePendente,
} from '../services/mortalityService';
import type { DeathInput, Lot, Profile } from '../../../types';

interface UseMortalityOptions {
  profile: Profile | null;
}

export const MENSAGEM_PENDENTES_ILEGIVEIS =
  'Não foi possível ler as mortes pendentes deste aparelho. O histórico pode estar incompleto: confira antes de lançar de novo.';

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

  const lotes = useMemo(() => lotesLocais.map((l) => semEscopo(l) as Lot), [lotesLocais]);

  // Mortes ainda na outbox, para exibição imediata (selo "Não enviada")
  const farmId = profile?.farm_id ?? '';
  const [pendentes, setPendentes] = useState<MortePendente[]>([]);
  const [erroPendentes, setErroPendentes] = useState<string | null>(null);
  const sequencia = useRef(0);
  const carregarPendentes = useCallback(async () => {
    // Resposta velha (de uma leitura anterior mais lenta) não sobrescreve a mais nova
    const minha = ++sequencia.current;
    try {
      const lista = await mortesPendentes(farmId || undefined);
      if (minha !== sequencia.current) return;
      setPendentes(lista);
      setErroPendentes(null);
    } catch {
      if (minha !== sequencia.current) return;
      // Outbox indisponível: mostra só o que está no banco local, mas AVISA: sem as pendentes
      // o usuário pode achar que a morte não foi salva e lançar de novo (baixa dupla).
      setErroPendentes(MENSAGEM_PENDENTES_ILEGIVEIS);
    }
  }, [farmId]);

  useEffect(() => {
    carregarPendentes();
    let cancelar = () => {};
    try {
      cancelar = assinarPendencias(() => { carregarPendentes(); });
    } catch {
      // Outbox indisponível: sem atualização automática
    }
    return cancelar;
  }, [carregarPendentes]);

  const deaths = useMemo(() => {
    const base = montarMortes(mortesLocais.map((m) => semEscopo(m)), lotes);
    // Quando o pacote traz a morte enviada, o id do banco difere da chave local do item
    // (mortes.id é gerado no servidor); o vínculo é a idempotency_key. Some a duplicata.
    const idsLocais = new Set<string>(base.map((d) => d.id));
    for (const m of mortesLocais) {
      const chave = (m as { idempotency_key?: string | null }).idempotency_key;
      if (chave) idsLocais.add(chave);
    }
    const nomePorLote = new Map(lotes.map((l) => [l.id, l.name]));
    const pendentesVisiveis = pendentes
      .filter((p) => !idsLocais.has(p.id))
      .map((p) => pendingDeathToRecord(p, nomePorLote.get(p.payload.input.lot_id)));
    return [...pendentesVisiveis, ...base].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
  }, [mortesLocais, lotes, pendentes]);

  const loading = aguardandoPacote || mortesCarregando || lotesCarregando;
  const error: string | null = erroPendentes;

  const registerDeath = async (input: DeathInput): Promise<boolean> => {
    if (!profile?.id || !profile?.farm_id) return false;
    // Baixa dupla: morte igual (lote + data + quantidade) já espera envio com outra chave
    try {
      const igual = acharMortePendenteIgual(await mortesPendentes(profile.farm_id), input);
      if (igual && !window.confirm(
        'Já existe uma morte igual (mesmo lote, data e quantidade) aguardando envio. ' +
        'Registrar de novo vai descontar os animais duas vezes. Deseja registrar mesmo assim?',
      )) {
        return false;
      }
    } catch {
      // Outbox indisponível: segue (o enfileirar acusa o problema)
    }
    setIsSubmitting(true);
    try {
      const result = await mortalityService.registerDeath(
        profile.farm_id,
        input,
        profile.id,
        profile.full_name,
        { loteNome: lotes.find((l) => l.id === input.lot_id)?.name },
      );
      await carregarPendentes();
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
        if (result.cancelado) {
          toast.info(result.message);
          await carregarPendentes();
          return true;
        }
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
