import type { ParadaDaRota } from '@central/dominio';

export function caminhoDaParada(base: string, { cocho, lote }: ParadaDaRota): string {
  return `${base}/${cocho.id}?lote=${encodeURIComponent(lote.id)}`;
}

export function chaveDaParada({ cocho, lote }: ParadaDaRota): string {
  return `${cocho.id}:${lote.id}`;
}

export function ehAParada(parada: ParadaDaRota, cochoId: string, loteId: string | null): boolean {
  return parada.cocho.id === cochoId && (loteId === null || parada.lote.id === loteId);
}
