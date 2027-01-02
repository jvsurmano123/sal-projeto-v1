import type { TipoDeLancamento } from '@central/dominio';

export const TIPOS_CORRIGIVEIS: ReadonlySet<TipoDeLancamento> = new Set<TipoDeLancamento>([
  'distribuicao',
  'batida',
  'estoque_entrada',
  'estoque_baixa',
  'estoque_ajuste',
  'nascimento',
  'morte',
  'pesagem',
  'desmama',
  'mudanca_categoria',
  'transferencia',
  'compra',
  'venda',
  'abate',
  'avaliacao_pasto',
  'chuva',
  'vedacao',
  'aplicacao_sanitaria',
  'trato_executado',
  'acao_comentada',
  'observacao',
  'acao_gerada',
  'acao_reaberta',
]);

export function podeCorrigir(tipo: TipoDeLancamento): boolean {
  return TIPOS_CORRIGIVEIS.has(tipo);
}
