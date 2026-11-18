import type { EfeitoOtimista } from './tipos';

/**
 * O efeito mexe na contagem de cabeças deste lote? (morte, nascimento,
 * transferência, ajuste ou edição legada com `animal_count`.) Usado para
 * recusar um ajuste de quantidade enquanto houver lançamento pendente (#34).
 */
export function mexeNasCabecasDoLote(efeito: EfeitoOtimista, loteId: string): boolean {
  return (
    (efeito.tipo === 'animais_lote' && efeito.loteId === loteId) ||
    (efeito.tipo === 'lote_alterado' && efeito.loteId === loteId && 'animal_count' in efeito.campos)
  );
}
