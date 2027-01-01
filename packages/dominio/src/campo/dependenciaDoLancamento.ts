import type { LancamentoDoCampo } from './lancamento.ts';

export function dependeDeAlgum(lancamento: LancamentoDoCampo, ids: ReadonlySet<string>): boolean {
  if (ids.size === 0) return false;
  const citados = JSON.stringify([lancamento.payload, lancamento.corrigeEventoId ?? null]);
  return [...ids].some((id) => id !== lancamento.id && citados.includes(`"${id}"`));
}
