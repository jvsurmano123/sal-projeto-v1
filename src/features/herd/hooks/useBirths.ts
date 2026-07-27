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
    if (!profile) throw new Error('Usuário não autenticado');
    if (!input.pasture_id) throw new Error('Pasto é obrigatório');
    if (!input.details || input.details.length === 0) throw new Error('Pelo menos uma raça deve ser informada');
    setIsSubmitting(true);
    try {
      const totalQuantity = input.details.reduce((sum, d) => sum + d.quantity, 0);

      const { data: pasture } = await supabase
        .from('pastures')
        .select('name')
        .eq('id', input.pasture_id)
        .single();
      const lotName = `Bezerros - ${pasture?.name || 'Desconhecido'}`;

      const inputBreedIds = [...new Set(input.details.map(d => d.breed_id))];

      const { data: foundLot } = await supabase
        .from('lots')
        .select('id, animal_count, breed_ids')
        .eq('pasture_id', input.pasture_id)
        .eq('name', lotName)
        .maybeSingle();

      let lotId: string;

      if (!foundLot) {
        const { data: newLot, error: createError } = await supabase
          .from('lots')
          .insert({
            name: lotName,
            pasture_id: input.pasture_id,
            farm_id: farmId,
            animal_count: totalQuantity,
            animal_category: 'bezerro',
            breed_ids: inputBreedIds,
          })
          .select()
          .single();
        if (createError) throw createError;
        lotId = newLot.id;
      } else {
        const novaQuantidade = (foundLot.animal_count || 0) + totalQuantity;
        const existingBreedIds = foundLot.breed_ids || [];
        const mergedBreedIds = [...new Set([...existingBreedIds, ...inputBreedIds])];
        const { error: updateError } = await supabase
          .from('lots')
          .update({ animal_count: novaQuantidade, breed_ids: mergedBreedIds })
          .eq('id', foundLot.id);
        if (updateError) throw updateError;
        lotId = foundLot.id;
      }

      const { data: birth, error } = await supabase
        .from('births')
        .insert({
          pasture_id: input.pasture_id,
          lot_id: lotId,
          birth_date: input.birth_date,
          quantity: totalQuantity,
          notes: input.notes || null,
          farm_id: farmId,
          registered_by: profile.id,
          registered_by_name: profile.full_name,
        })
        .select()
        .single();
      if (error) throw error;

      const detailInserts = input.details.map(d => ({
        birth_id: birth.id,
        breed_id: d.breed_id,
        sex: d.sex,
        quantity: d.quantity,
      }));

      const { error: detailsError } = await supabase
        .from('birth_details')
        .insert(detailInserts);
      if (detailsError) throw detailsError;

      await refresh();
    } finally {
      setIsSubmitting(false);
    }
  }, [farmId, profile, refresh]);

  const revertBirth = useCallback(async (id: string) => {
    setIsSubmitting(true);
    try {
      const { data: birth } = await supabase
        .from('births')
        .select('lot_id, quantity')
        .eq('id', id)
        .single();

      const { error: detailsError } = await supabase
        .from('birth_details')
        .delete()
        .eq('birth_id', id);
      if (detailsError) throw detailsError;

      const { error } = await supabase
        .from('births')
        .delete()
        .eq('id', id);
      if (error) throw error;

      if (birth?.lot_id) {
        const { data: lot } = await supabase
          .from('lots')
          .select('animal_count')
          .eq('id', birth.lot_id)
          .single();

        if (lot) {
          const newCount = Math.max(0, (lot.animal_count || 0) - (birth.quantity || 0));
          await supabase
            .from('lots')
            .update({ animal_count: newCount })
            .eq('id', birth.lot_id);
        }
      }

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
