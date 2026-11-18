/**
 * Regras puras do Modo Campo (sem React, sem Supabase), para poder testar.
 */
import { lotesAtivos } from '@/entities/lots/arquivamento';
import { lotesParaEscrita } from '@/entities/lots/provisorio';
import type { Farm, Lot, Pasture, Supplement } from '@/types';

/** Situação da entrega de um lote no dia escolhido. */
export type StatusEntrega =
  /** Registrada no aparelho, ainda não chegou ao servidor. */
  | 'pendente'
  /** Confirmada no servidor (por este ou por outro tratador). */
  | 'enviado'
  /** O envio falhou de vez e está na lista de falhas. */
  | 'falhou';

/** Data local (fuso do aparelho) no formato YYYY-MM-DD. */
export function dataLocalISO(data: Date = new Date()): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

/** Intervalo [início, fim] do dia local `diaISO` (YYYY-MM-DD), em ISO UTC. */
export function intervaloDoDia(diaISO: string): { inicio: string; fim: string } {
  const inicio = new Date(`${diaISO}T00:00:00`);
  const fim = new Date(`${diaISO}T23:59:59.999`);
  return { inicio: inicio.toISOString(), fim: fim.toISOString() };
}

/** A entrega (timestamp ISO) caiu no dia local `diaISO`? */
export function entregaNoDia(deliveryDate: string | null | undefined, diaISO: string): boolean {
  if (!deliveryDate) return false;
  const data = new Date(deliveryDate);
  if (Number.isNaN(data.getTime())) return false;
  return dataLocalISO(data) === diaISO;
}

/**
 * Lotes que podem receber sal: ativos (`arquivado_em IS NULL`), com pasto,
 * com o pasto entre os carregados e no máximo UM por pasto (regra
 * "um lote ativo por pasto", CONTRATO.md §1). Se o banco ainda devolver mais
 * de um (dado antigo, antes do índice único), fica o mais recente.
 */
export function lotesDaRotaDeCampo(
  lots: readonly Lot[] | null | undefined,
  pastures?: readonly Pick<Pasture, 'id'>[] | null,
): Lot[] {
  const pastosConhecidos = pastures ? new Set(pastures.map((p) => p.id)) : null;
  const porPasto = new Map<string, Lot>();

  // Lote provisório (nascimento offline em pasto vazio) tem id local: não recebe abastecimento.
  for (const lote of lotesParaEscrita(lotesAtivos(lots))) {
    if (!lote.pasture_id) continue;
    if (pastosConhecidos && !pastosConhecidos.has(lote.pasture_id)) continue;
    const atual = porPasto.get(lote.pasture_id);
    if (!atual || (lote.created_at ?? '') > (atual.created_at ?? '')) {
      porPasto.set(lote.pasture_id, lote);
    }
  }

  return [...porPasto.values()];
}

/** Peso do saco da fazenda; `null` enquanto não carregou (nunca chuta 30 kg). */
export function pesoDoSaco(farm: Pick<Farm, 'bag_weight_kg'> | null | undefined): number | null {
  const peso = Number(farm?.bag_weight_kg);
  return Number.isFinite(peso) && peso > 0 ? peso : null;
}

/** Meta semanal do lote. `bags` é 0 quando o peso do saco ainda não é conhecido. */
export function calcularMetaDoLote(
  lot: Pick<Lot, 'animal_count' | 'supplement_id'>,
  supplements: readonly Pick<Supplement, 'id' | 'consumption_g_day'>[],
  pesoSaco: number | null,
): { bags: number; kg: number } {
  const supplement = supplements.find((s) => s.id === lot.supplement_id);
  const consumo = supplement?.consumption_g_day || 0;
  const kg = ((lot.animal_count || 0) * consumo * 7) / 1000;
  return { bags: pesoSaco ? Math.ceil(kg / pesoSaco) : 0, kg };
}

interface EntregaLocal {
  lot_id: string;
  delivery_date: string;
}

/**
 * Junta o que está no aparelho com o que o servidor confirmou.
 * O servidor ganha: se a entrega está lá, é `enviado`, mesmo que ainda haja
 * cópia na fila local.
 */
export function montarStatusEntregas(params: {
  diaISO: string;
  pendentes: readonly EntregaLocal[];
  falhas: readonly EntregaLocal[];
  enviados: readonly (string | null)[];
}): Map<string, StatusEntrega> {
  const status = new Map<string, StatusEntrega>();
  for (const f of params.falhas) {
    if (f.lot_id && entregaNoDia(f.delivery_date, params.diaISO)) status.set(f.lot_id, 'falhou');
  }
  for (const p of params.pendentes) {
    if (p.lot_id && entregaNoDia(p.delivery_date, params.diaISO)) status.set(p.lot_id, 'pendente');
  }
  for (const lotId of params.enviados) {
    if (lotId) status.set(lotId, 'enviado');
  }
  return status;
}

/** Resolve com a posição do GPS ou `null`, nunca demora mais que `timeoutMs`. */
export function obterLocalizacao(
  timeoutMs = 10000,
  geo: Geolocation | undefined = typeof navigator !== 'undefined' ? navigator.geolocation : undefined,
): Promise<{ latitude: number; longitude: number } | null> {
  if (!geo) return Promise.resolve(null);
  return new Promise((resolve) => {
    let resolvido = false;
    const terminar = (valor: { latitude: number; longitude: number } | null) => {
      if (resolvido) return;
      resolvido = true;
      clearTimeout(timer);
      resolve(valor);
    };
    // A permissão do GPS pode nunca responder (prompt ignorado): o timeout
    // da própria API não conta esse tempo, então usamos um timer nosso.
    const timer = setTimeout(() => terminar(null), timeoutMs);
    try {
      geo.getCurrentPosition(
        (p) => terminar({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
        () => terminar(null),
        { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60000 },
      );
    } catch {
      terminar(null);
    }
  });
}
