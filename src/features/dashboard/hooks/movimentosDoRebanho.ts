import { supabase } from '@/lib/supabase';
import { buscarTodasAsPaginas } from '@/lib/buscarTodasAsPaginas';
import { lerTabela, type Escopo } from '@/lib/bancoLocal';
import type { MorteParaEfetivo, NascimentoParaEfetivo } from '@/entities/lots/efetivoDoRebanho';

/**
 * Mortes e nascimentos da fazenda, para reconstruir o rebanho dia a dia
 * (ver `@/entities/lots/efetivoDoRebanho`). Qualquer erro lança: nada de dado parcial.
 *
 * Servidor: mortes pela RPC `listar_mortes` (a tabela `mortes` não tem SELECT direto) e
 * nascimentos pela tabela `births`, desde `desde` (AAAA-MM-DD).
 */
export async function carregarMovimentosDoServidor(
  farmId: string,
  desde: string,
): Promise<{ mortes: MorteParaEfetivo[]; nascimentos: NascimentoParaEfetivo[] }> {
  const [mortesRes, nascimentos] = await Promise.all([
    buscarTodasAsPaginas<MorteParaEfetivo>((de, ate) =>
      supabase.rpc('listar_mortes', { p_farm_id: farmId })
        .order('death_date', { ascending: true })
        .order('id', { ascending: true })
        .range(de, ate),
    ),
    buscarTodasAsPaginas<NascimentoParaEfetivo>((de, ate) =>
      supabase.from('births')
        .select('id, lot_id, quantity, birth_date')
        .eq('farm_id', farmId)
        .gte('birth_date', desde)
        .order('birth_date', { ascending: true })
        .order('id', { ascending: true })
        .range(de, ate),
    ),
  ]);
  const mortes = mortesRes
    .filter((m) => m.death_date >= desde)
    .map((m) => ({ lot_id: m.lot_id, quantity: m.quantity, death_date: m.death_date }));
  return { mortes, nascimentos };
}

/** Banco local (pacote de campo): mortes e nascimentos dos últimos 365 dias. */
export async function carregarMovimentosDoAparelho(
  escopo: Escopo,
  farmId: string,
): Promise<{ mortes: MorteParaEfetivo[]; nascimentos: NascimentoParaEfetivo[] }> {
  const [mortes, nascimentos] = await Promise.all([lerTabela('mortes', escopo), lerTabela('nascimentos', escopo)]);
  return {
    mortes: mortes
      .filter((m) => m.farm_id === farmId)
      .map((m) => ({ lot_id: m.lot_id, quantity: m.quantity, death_date: m.death_date })),
    nascimentos: nascimentos
      .filter((n) => n.farm_id === farmId)
      .map((n) => ({ lot_id: n.lot_id, quantity: n.quantity, birth_date: n.birth_date })),
  };
}
