import { supabase } from '@/lib/supabase';
import { contarPendencias, enfileirar, listarPendencias, processarAgora } from '@/lib/outbox';
import {
  validarAbastecimento,
  type PayloadAbastecimento,
} from '@/lib/outbox/executores/campoETransferencia';
import type { Lot, Supplement, Farm } from '@/types';
import { lerTabela, type Escopo } from '@/lib/bancoLocal';
import {
  calcularMetaDoLote,
  dataLocalISO,
  entregaNoDia,
  intervaloDoDia,
  pesoDoSaco,
} from '../lib/rotaCampo';

interface FulfillmentData extends Partial<PayloadAbastecimento> {
  /** Chave de idempotência (PK em `distributions`). */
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
   * Salva um abastecimento na outbox (grava no aparelho e envia assim que der).
   * Rejeita se os dados forem inválidos ou se não conseguiu guardar
   * (`ErroOutboxCheia`, `ErroSemEspaco`).
   */
  async saveFulfillment(data: FulfillmentData): Promise<void> {
    const { id, ...payload } = data;
    const invalido = validarAbastecimento(payload);
    if (invalido) throw new Error(invalido);
    await enfileirar<PayloadAbastecimento>('abastecimento', payload, { id });
  },

  /**
   * Retorna um Set de lot_id que já tiveram distribuição na data alvo.
   * Online, confere no servidor; offline (ou com erro), usa as distribuições
   * do pacote de campo guardadas no aparelho (`escopo`).
   */
  async getCompletedLots(targetDate?: string, escopo?: Escopo | null): Promise<Set<string>> {
    const pending = (await listarPendencias()).filter(
      (i) => i.tipo === 'abastecimento' && i.estado !== 'falhou'
    );
    const completedSet = new Set<string>();
    const dia = targetDate || dataLocalISO();

    pending.forEach(({ payload }) => {
      const p = payload as PayloadAbastecimento;
      if (p.lot_id && entregaNoDia(p.delivery_date, dia)) {
        completedSet.add(p.lot_id);
      }
    });

    let consultouServidor = false;
    if (navigator.onLine) {
      // Entregas de qualquer usuário: dois tratadores no mesmo retiro precisam
      // ver a entrega um do outro.
      const { inicio, fim } = intervaloDoDia(dia);
      try {
        const { data, error } = await supabase
          .from('distributions')
          .select('lot_id')
          .gte('delivery_date', inicio)
          .lte('delivery_date', fim);
        if (error) throw error;
        (data ?? []).forEach((d: { lot_id: string | null }) => { if (d.lot_id) completedSet.add(d.lot_id); });
        consultouServidor = true;
      } catch (err) {
        console.warn('[fieldService] Erro ao consultar entregas do dia:', err);
      }
    }

    if (!consultouServidor && escopo) {
      const locais = await lerTabela('distribuicoes', escopo);
      locais.forEach((d) => {
        if (d.lot_id && entregaNoDia(d.delivery_date, dia)) completedSet.add(d.lot_id);
      });
    }

    return completedSet;
  },

  /**
   * Envia agora tudo o que está na outbox (todos os tipos, em ordem).
   * `synced` = quantos subiram; `failed` = quantos foram recusados nesta rodada.
   */
  async forceSync(): Promise<{ synced: number; failed: number; total: number }> {
    const antes = await contarPendencias();
    await processarAgora();
    const depois = await contarPendencias();
    const failed = Math.max(0, depois.comProblema - antes.comProblema);
    const synced = Math.max(0, antes.aguardando - depois.aguardando - failed);
    return { synced, failed, total: antes.aguardando };
  },
};
