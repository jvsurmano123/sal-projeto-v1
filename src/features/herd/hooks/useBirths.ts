import { useMemo, useState, useCallback, useEffect } from 'react';
import { toast } from 'sonner';
import { assinarPendencias } from '@/lib/outbox';
import { useTabelaLocal } from '@/hooks/useBancoLocal';
import { useEstadoDoCampo, useSemConexao } from './useEstadoDoCampo';
import { semEscopo } from '../utils/lotesLocais';
import {
  birthService,
  nascimentosPendentes,
  pendingBirthToRecord,
  reversoesDeNascimentoPendentes,
  type NascimentoPendente,
  type OpcoesRegistroNascimento,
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

  // Nascimentos e reversões ainda na outbox, para exibição imediata
  const [pendentes, setPendentes] = useState<NascimentoPendente[]>([]);
  const [reversoes, setReversoes] = useState<Set<string>>(new Set());

  useEffect(() => {
    let ativo = true;
    const carregar = async () => {
      try {
        const [lista, revertidos] = await Promise.all([
          nascimentosPendentes(farmId || undefined),
          reversoesDeNascimentoPendentes(),
        ]);
        if (!ativo) return;
        setPendentes(lista);
        setReversoes(revertidos);
      } catch {
        // Outbox indisponível: mostra só o que está no banco local
      }
    };
    carregar();
    let cancelar = () => {};
    try {
      cancelar = assinarPendencias(() => { carregar(); });
    } catch {
      // Outbox indisponível: sem atualização automática
    }
    // Depois do envio, o pacote de campo é baixado de novo sozinho
    // (`app:data-synced`) e os nascimentos enviados chegam ao banco local.
    return () => {
      ativo = false;
      cancelar();
    };
  }, [farmId]);

  const mergedBirths = useMemo(() => {
    const upserts = pendentes.filter((p) => !reversoes.has(p.id)).map(pendingBirthToRecord);
    const upsertIds = new Set(upserts.map((u) => u.id));
    const base = (births || []).filter((b) => !reversoes.has(b.id) && !upsertIds.has(b.id));
    return [...base, ...upserts];
  }, [births, pendentes, reversoes]);

  const registerBirth = useCallback(async (input: BirthInput, opcoes?: OpcoesRegistroNascimento) => {
    if (!profile) throw new Error('Usuário não autenticado');
    if (!input.pasture_id) throw new Error('Pasto é obrigatório');
    if (!input.details || input.details.length === 0) throw new Error('Pelo menos uma raça deve ser informada');
    setIsSubmitting(true);
    try {
      const result = await birthService.register(farmId, profile, input, opcoes);
      if (result.offline) {
        toast.info('Sem conexão: nascimento salvo no aparelho. Ele será enviado quando a conexão voltar.');
      } else {
        toast.success('Nascimento salvo. Ele está sendo enviado ao servidor.');
      }
    } catch (err) {
      // Não salvou no aparelho (outbox cheia, sem espaço…): a mensagem diz o que fazer
      toast.error(err instanceof Error ? err.message : 'Erro ao registrar nascimento');
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  }, [farmId, profile]);

  const revertBirth = useCallback(async (id: string) => {
    setIsSubmitting(true);
    try {
      const result = await birthService.revert(farmId, id, escopo, profile?.id);
      if (result.cancelado) toast.info('Nascimento pendente removido antes de ser enviado.');
      else if (result.offline) toast.info('Reversão salva no aparelho. Ela será enviada quando a conexão voltar.');
      else {
        // Online a reversão vai direto à RPC: baixa o pacote para a lista refletir.
        toast.success('Nascimento revertido.');
        await refresh();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao reverter nascimento');
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  }, [farmId, refresh, escopo, profile?.id]);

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
