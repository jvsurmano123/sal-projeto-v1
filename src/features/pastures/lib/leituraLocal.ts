/**
 * Leitura de retiros e pastos a partir do banco local (pacote de campo).
 *
 * Funções puras: recebem as linhas locais e devolvem o mesmo formato que as
 * consultas antigas ao Supabase devolviam (inclusive o join
 * `pastures` + `retiros!inner(*)`), já ordenado por nome.
 */
import { ordenarPorNome } from '@/lib/bancoLocal';
import type { Pasture, Profile, Retiro } from '@/types';

/** Linha local sem o campo `escopo` (as telas e os envios não conhecem essa coluna). */
export function semEscopo<T extends { escopo?: unknown }>(linha: T): Omit<T, 'escopo'> {
  const copia: Partial<T> = { ...linha };
  delete copia.escopo;
  return copia as Omit<T, 'escopo'>;
}

/** Pasto com o retiro embutido, como no `select('*, retiros!inner(*)')`. */
export type PastoComRetiro = Pasture & { retiros: Retiro };

type PerfilLeitura = { role?: Profile['role'] | null; retiro_ids?: string[] } | null | undefined;

/** Retiros que o capataz enxerga (`null` = todos). Mesmo critério das consultas antigas. */
export function retirosPermitidos(perfil: PerfilLeitura): Set<string> | null {
  if (perfil?.role !== 'foreman' || !perfil.retiro_ids?.length) return null;
  return new Set(perfil.retiro_ids);
}

/** Retiros da fazenda (do capataz, só os dele), por nome. */
export function retirosDaFazenda(
  retiros: readonly (Retiro & { escopo?: unknown })[],
  farmId: string | null | undefined,
  perfil: PerfilLeitura,
): Retiro[] {
  if (!farmId) return [];
  const permitidos = retirosPermitidos(perfil);
  return ordenarPorNome(
    retiros
      .filter((r) => r.farm_id === farmId && (!permitidos || permitidos.has(r.id)))
      .map((r) => semEscopo(r) as Retiro),
  );
}

/**
 * Pastos da fazenda com o retiro embutido (inner join: pasto sem retiro da
 * fazenda fica de fora), por nome. Capataz: só os pastos dos retiros dele.
 */
export function pastosDaFazenda(
  pastures: readonly (Pasture & { escopo?: unknown })[],
  retiros: readonly (Retiro & { escopo?: unknown })[],
  farmId: string | null | undefined,
  perfil: PerfilLeitura,
): PastoComRetiro[] {
  if (!farmId) return [];
  const permitidos = retirosPermitidos(perfil);
  const retiroPorId = new Map(
    retiros.filter((r) => r.farm_id === farmId).map((r) => [r.id, semEscopo(r) as Retiro]),
  );
  const resultado: PastoComRetiro[] = [];
  for (const p of pastures) {
    const retiro = retiroPorId.get(p.retiro_id);
    if (!retiro) continue;
    if (permitidos && !permitidos.has(p.retiro_id)) continue;
    resultado.push({ ...(semEscopo(p) as Pasture), retiros: retiro });
  }
  return ordenarPorNome(resultado);
}
