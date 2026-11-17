/**
 * Dados do Modo Campo, lidos do banco local (pacote de campo).
 *
 * - A rota (fazenda, retiros, pastos, suplementos e lotes) vem do escopo
 *   `fazenda:usuário` no banco local. O pacote já chega filtrado para o capataz
 *   (mesma visibilidade do RLS); mesmo assim os retiros e pastos são filtrados
 *   pelos `retiro_ids` do perfil, como as consultas antigas faziam.
 * - Não há prazo de validade: o dado vale até chegar outro pacote.
 * - O antigo cache `campo_<farm>_<user>` do CacheEngine foi aposentado. A
 *   migração dele para o banco local fica em `src/lib/migrarCacheAntigo.ts`.
 */
import { escopoDe, lerTabela, type LinhaDe } from '@/lib/bancoLocal';
import type { Farm, Lot, Pasture, Profile, Retiro, Supplement } from '@/types';
import { pastosDaFazenda, retirosDaFazenda, semEscopo } from '@/features/pastures/lib/leituraLocal';
import { lotesDaRotaDeCampo } from '../lib/rotaCampo';

export type PerfilCampo = Pick<Profile, 'id' | 'role' | 'farm_id' | 'retiro_ids'>;

export interface DadosCampo {
  farm: Farm | null;
  retiros: Retiro[];
  pastures: Pasture[];
  supplements: Supplement[];
  lots: Lot[];
}

/** Linhas locais que a rota usa. */
export interface TabelasDoCampo {
  farms: readonly LinhaDe<'farms'>[];
  retiros: readonly LinhaDe<'retiros'>[];
  pastures: readonly LinhaDe<'pastures'>[];
  supplements: readonly LinhaDe<'supplements'>[];
  lots: readonly LinhaDe<'lots'>[];
}

/**
 * Monta a rota do campo a partir das linhas locais (função pura).
 * Lotes: só ativos, com pasto entre os da rota e um por pasto.
 */
export function montarDadosDoCampo(
  tabelas: TabelasDoCampo,
  farmId: string,
  perfil: Pick<PerfilCampo, 'role' | 'retiro_ids'> | null,
): DadosCampo {
  const farmLinha = tabelas.farms.find((f) => f.id === farmId);
  const retiros = retirosDaFazenda(tabelas.retiros, farmId, perfil);
  const pastures = pastosDaFazenda(tabelas.pastures, tabelas.retiros, farmId, perfil);
  const supplements = tabelas.supplements
    .filter((s) => s.farm_id === farmId)
    .map((s) => semEscopo(s) as Supplement);
  const lots = lotesDaRotaDeCampo(
    tabelas.lots.filter((l) => l.farm_id === farmId).map((l) => semEscopo(l) as Lot),
    pastures,
  );
  return {
    farm: farmLinha ? (semEscopo(farmLinha) as Farm) : null,
    retiros,
    pastures,
    supplements,
    lots,
  };
}

/** Lê a rota do campo do banco local (sem rede). */
export async function lerDadosDoCampo(farmId: string, perfil: PerfilCampo): Promise<DadosCampo> {
  const escopo = escopoDe(farmId, perfil.id);
  const [farms, retiros, pastures, supplements, lots] = await Promise.all([
    lerTabela('farms', escopo),
    lerTabela('retiros', escopo),
    lerTabela('pastures', escopo),
    lerTabela('supplements', escopo),
    lerTabela('lots', escopo),
  ]);
  return montarDadosDoCampo({ farms, retiros, pastures, supplements, lots }, farmId, perfil);
}
