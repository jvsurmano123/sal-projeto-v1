import type { PacoteDoCampo } from '@central/dominio';

export function nomeDoInsumo(foto: PacoteDoCampo, insumoId: string): string {
  return foto.insumos.find(({ id }) => id === insumoId)?.nome ?? 'Insumo';
}

export function nomeDoLote(foto: PacoteDoCampo, loteId: string): string {
  return foto.lotes.find(({ id }) => id === loteId)?.nome ?? 'Lote';
}

export function nomeDaCategoriaDoCampo(foto: PacoteDoCampo, categoriaId: string): string {
  return foto.categorias.find(({ id }) => id === categoriaId)?.nome ?? 'Categoria';
}
