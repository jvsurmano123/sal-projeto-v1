import type { EfeitoOtimista, ItemOutboxVisivel } from '@/lib/outbox';

/** `pendente`: aguardando envio. `falhou`: recusado, ou parado por um lançamento que foi recusado. */
export type MarcaDoLote = 'pendente' | 'falhou';

type ItemParaMarca = Pick<ItemOutboxVisivel, 'id' | 'estado' | 'bloqueadoPor'>;
type EfeitoComItem = EfeitoOtimista & { itemId: string };

function loteDoEfeito(efeito: EfeitoOtimista): string | null {
  switch (efeito.tipo) {
    case 'animais_lote':
    case 'lote_alterado':
    case 'lote_removido':
      return efeito.loteId;
    case 'lote_novo':
      return efeito.lote.id;
    default:
      return null;
  }
}

/**
 * Para cada lote com lançamento na fila, a marca da linha (issue #36):
 * `falhou` vence `pendente`. Os efeitos devem incluir os dos itens que falharam
 * (`efeitosPendentes({ incluirFalhos: true })`), para o lote marcado aparecer.
 */
export function calcularMarcasDosLotes(
  itens: readonly ItemParaMarca[],
  efeitos: readonly EfeitoComItem[],
): Map<string, MarcaDoLote> {
  const porId = new Map(itens.map((i) => [i.id, i]));
  const marcas = new Map<string, MarcaDoLote>();
  for (const efeito of efeitos) {
    const item = porId.get(efeito.itemId);
    const loteId = loteDoEfeito(efeito);
    if (!item || !loteId) continue;
    const marca: MarcaDoLote = item.estado === 'falhou' || item.bloqueadoPor ? 'falhou' : 'pendente';
    if (marcas.get(loteId) !== 'falhou') marcas.set(loteId, marca);
  }
  return marcas;
}
