import { supabase } from '@/lib/supabase';
import {
  addPendingDistribution,
  syncPendingData,
  getPendingDistributions,
  forceSyncPendingData,
} from '@/lib/offlineSync';
import type { Lot, Supplement, Farm } from '@/types';

interface FulfillmentData {
  id: string;
  lot_id: string;
  amount_delivered_kg: number;
  delivery_date: string;
  cocho_quality: 'good' | 'bad';
  has_reservoir: boolean;
  reservoir_bags_before?: number;
  reservoir_bags_added?: number;
  cocho_bags_added: number;
  notes?: string | null;
  latitude?: number;
  longitude?: number;
}

export const fieldService = {
  /**
   * Calcula a meta de sacs/kg para um lote baseado no consumo do suplemento.
   */
  getLotTarget(
    lot: Lot,
    supplement: Supplement | undefined,
    farm: Farm | null
  ): { bags: number; kg: number } {
    const consumption = supplement?.consumption_g_day || 0;
    const dailyKg = (lot.animal_count * consumption) / 1000;
    const totalTargetKg = dailyKg * 7;
    const bagWeight = farm?.bag_weight_kg || 30;
    return {
      bags: Math.ceil(totalTargetKg / bagWeight),
      kg: totalTargetKg,
    };
  },

  /**
   * Salva um abastecimento na fila offline e tenta sincronizar.
   */
  async saveFulfillment(data: FulfillmentData): Promise<void> {
    await addPendingDistribution(data);
    if (navigator.onLine) {
      syncPendingData().catch((err) =>
        console.error('Background sync failed:', err)
      );
    }
  },

  /**
   * Retorna um Set de lot_id que já tiveram distribuição na data alvo.
   */
  async getCompletedLots(targetDate?: string, userId?: string): Promise<Set<string>> {
    const pending = await getPendingDistributions();
    const completedSet = new Set<string>();
    const targetISO = targetDate || new Date().toISOString().split('T')[0];

    pending.forEach((p) => {
      if (p.lot_id && p.delivery_date?.startsWith(targetISO)) {
        completedSet.add(p.lot_id);
      }
    });

    if (navigator.onLine) {
      const d = targetDate
        ? new Date(targetDate + 'T00:00:00')
        : new Date();
      d.setHours(0, 0, 0, 0);
      const endD = new Date(d);
      endD.setHours(23, 59, 59, 999);

      let query = supabase
        .from('distributions')
        .select('lot_id')
        .gte('delivery_date', d.toISOString())
        .lte('delivery_date', endD.toISOString());

      if (!targetDate && userId) {
        query = query.eq('delivered_by', userId);
      }

      const { data } = await query;
      if (data) data.forEach((d) => { if (d.lot_id) completedSet.add(d.lot_id); });
    }

    return completedSet;
  },

  /**
   * Força sincronização de todos os dados pendentes.
   */
  async forceSync(): Promise<{ synced: number; failed: number; total: number }> {
    return forceSyncPendingData();
  },
};
