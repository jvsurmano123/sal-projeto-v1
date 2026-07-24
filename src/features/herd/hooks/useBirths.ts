import { useMemo, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useOfflineData } from '@/hooks/useOfflineData';
import type { BirthRecord, BirthInput, Profile } from '@/types';

const MONTHS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

export function useBirths(profile: Profile | null) {
  const farmId = profile?.farm_id ?? '';
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: births, loading: birthsLoading, error, isOffline, refresh } = useOfflineData<BirthRecord>({
    key: `births_${farmId}`,
    tableName: 'births',
    filter: (q) => q.eq('farm_id', farmId).order('birth_date', { ascending: false }),
    dependencies: [farmId],
    enabled: !!farmId,
  });

  const registerBirth = useCallback(async (input: BirthInput) => {
    // Validação: pasto é obrigatório
    if (!profile) throw new Error('Usuário não autenticado');
    if (!input.pasture_id) throw new Error('Pasto é obrigatório');
    setIsSubmitting(true);
    try {
      // 1. Buscar nome do pasto para criar nome do lote de bezerros
      const { data: pasture } = await supabase
        .from('pastures')
        .select('name')
        .eq('id', input.pasture_id)
        .single();
      const lotName = `Bezerros - ${pasture?.name || 'Desconhecido'}`;

      // 2. Encontrar ou criar lote de bezerros no pasto
      let { data: existingLot } = await supabase
        .from('lots')
        .select('id, animal_count')
        .eq('pasture_id', input.pasture_id)
        .eq('name', lotName)
        .maybeSingle();

      if (!existingLot) {
        // Criar novo lote de bezerros
        const { data: newLot, error: createError } = await supabase
          .from('lots')
          .insert({
            name: lotName,
            pasture_id: input.pasture_id,
            farm_id: farmId,
            animal_count: input.quantity,
            animal_category: 'bezerro',
          })
          .select()
          .single();
        if (createError) throw createError;
        existingLot = newLot as { id: string; animal_count: number };
      } else {
        // Incrementar quantidade do lote existente
        const novaQuantidade = (existingLot.animal_count || 0) + input.quantity;
        const { error: updateError } = await supabase
          .from('lots')
          .update({ animal_count: novaQuantidade })
          .eq('id', existingLot.id);
        if (updateError) throw updateError;
      }

      // 3. Registrar nascimento vinculado ao pasto e ao lote
      const { error } = await supabase.from('births').insert({
        pasture_id: input.pasture_id,
        lot_id: existingLot.id,
        birth_date: input.birth_date,
        quantity: input.quantity,
        notes: input.notes || null,
        farm_id: farmId,
        registered_by: profile.id,
        registered_by_name: profile.full_name,
      });
      if (error) throw error;

      await refresh();
    } finally {
      setIsSubmitting(false);
    }
  }, [farmId, profile, refresh]);

  const revertBirth = useCallback(async (id: string) => {
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('births').delete().eq('id', id);
      if (error) throw error;
      await refresh();
    } finally {
      setIsSubmitting(false);
    }
  }, [refresh]);

  const birthMonths = useMemo(() => {
    const now = new Date();
    const months: { month: string; year: number; monthLabel: string; total: number; records: BirthRecord[] }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const records = (births || []).filter(b => {
        const bd = new Date(b.birth_date);
        return bd.getFullYear() === year && bd.getMonth() === month;
      });
      const total = records.reduce((s, r) => s + r.quantity, 0);
      months.push({ month: `${month + 1}`, year, monthLabel: `${MONTHS[month]} '${String(year).slice(2)}`, total, records });
    }
    return months;
  }, [births]);

  const totalBirths = useMemo(() =>
    (births || []).reduce((s, r) => s + r.quantity, 0),
  [births]
  );

  return {
    births,
    birthMonths,
    totalBirths,
    loading: birthsLoading || isSubmitting,
    error,
    isOffline,
    registerBirth,
    revertBirth,
    refresh,
  };
}
