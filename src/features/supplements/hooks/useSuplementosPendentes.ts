import { useEffect, useMemo, useState } from 'react';
import { assinarPendencias, listarPendencias, type ItemOutbox } from '@/lib/outbox';
import type { PayloadSuplemento } from '@/lib/outbox/executores/suplementosConfinamentoReposicao';
import type { Supplement } from '@/types';

/**
 * Junta aos suplementos do servidor/cache o que ainda está na outbox: os
 * criados offline aparecem e os excluídos offline somem. Itens em `falhou`
 * também contam (o lançamento continua valendo até o usuário descartar).
 * Função pura, exportada para teste.
 */
export function mesclarSuplementosPendentes(
  base: Supplement[],
  itens: Array<Pick<ItemOutbox, 'tipo' | 'payload' | 'farmId'>>,
  farmId?: string,
): Supplement[] {
  const criados = new Map<string, Supplement>();
  const excluidos = new Set<string>();
  for (const item of itens) {
    if (item.tipo !== 'suplemento') continue;
    const p = item.payload as PayloadSuplemento;
    if (p.acao === 'criar') {
      if (farmId && p.farm_id !== farmId) continue;
      criados.set(p.id, {
        id: p.id,
        farm_id: p.farm_id,
        name: p.name,
        consumption_g_day: p.consumption_g_day,
      } as Supplement);
      excluidos.delete(p.id);
    } else {
      excluidos.add(p.id);
      criados.delete(p.id);
    }
  }
  if (criados.size === 0 && excluidos.size === 0) return base;
  const restantes = base.filter((s) => !excluidos.has(s.id) && !criados.has(s.id));
  return [...restantes, ...criados.values()];
}

/**
 * Suplementos como o aparelho os enxerga agora (servidor/cache + outbox).
 * Recalcula a cada mudança da outbox. Se a outbox não responder, devolve os
 * suplementos como vieram.
 */
export function useSuplementosPendentes(base: Supplement[], farmId?: string): Supplement[] {
  const [itens, setItens] = useState<Array<Pick<ItemOutbox, 'tipo' | 'payload' | 'farmId'>>>([]);

  useEffect(() => {
    let ativo = true;
    const carregar = async () => {
      try {
        const todos = await listarPendencias();
        if (ativo) setItens(todos.filter((i) => i.tipo === 'suplemento'));
      } catch {
        if (ativo) setItens([]);
      }
    };
    void carregar();
    let parar: (() => void) | undefined;
    try {
      parar = assinarPendencias(() => void carregar());
    } catch {
      parar = undefined;
    }
    return () => {
      ativo = false;
      parar?.();
    };
  }, []);

  return useMemo(() => mesclarSuplementosPendentes(base, itens, farmId), [base, itens, farmId]);
}
