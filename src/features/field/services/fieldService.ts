import { supabase } from '@/lib/supabase';
import { distributionSync } from '@/services/DistributionSync';
import type { Lot, Supplement, Farm } from '@/types';
import {
  calcularMetaDoLote,
  dataLocalISO,
  entregaNoDia,
  intervaloDoDia,
  pesoDoSaco,
} from '../lib/rotaCampo';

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
    // Sem peso do saco carregado, `bags` = 0 (nunca chuta 30 kg)
    return calcularMetaDoLote(lot, supplement ? [supplement] : [], pesoDoSaco(farm));
  },

  /**
   * Salva um abastecimento na fila offline e tenta sincronizar.
   */
  async saveFulfillment(data: FulfillmentData): Promise<void> {
    await distributionSync.addDistribution(data);
    if (navigator.onLine) {
      distributionSync.processQueue().catch((err) =>
        console.error('Background sync failed:', err)
      );
    }
  },

  /**
   * Retorna um Set de lot_id que já tiveram distribuição na data alvo.
   */
  async getCompletedLots(targetDate?: string): Promise<Set<string>> {
    const pending = await distributionSync.getQueue();
    const completedSet = new Set<string>();
    const dia = targetDate || dataLocalISO();

    pending.forEach((p) => {
      if (p.lot_id && entregaNoDia(p.delivery_date, dia)) {
        completedSet.add(p.lot_id);
      }
    });

    if (navigator.onLine) {
      // Entregas de qualquer usuário: dois tratadores no mesmo retiro precisam
      // ver a entrega um do outro.
      const { inicio, fim } = intervaloDoDia(dia);
      const { data, error } = await supabase
        .from('distributions')
        .select('lot_id')
        .gte('delivery_date', inicio)
        .lte('delivery_date', fim);
      if (error) {
        console.warn('[fieldService] Erro ao consultar entregas do dia:', error);
      } else if (data) {
        data.forEach((d) => { if (d.lot_id) completedSet.add(d.lot_id); });
      }
    }

    return completedSet;
  },

  /**
   * Força sincronização de todos os dados pendentes.
   */
  async forceSync(): Promise<{ synced: number; failed: number; total: number }> {
    return distributionSync.forceSyncAll();
  },
};
