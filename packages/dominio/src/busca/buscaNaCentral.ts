export const TIPOS_DA_BUSCA_NA_CENTRAL = ['cliente', 'fazenda', 'lote', 'pasto', 'entrega', 'documento'] as const;

export type TipoDaBuscaNaCentral = (typeof TIPOS_DA_BUSCA_NA_CENTRAL)[number];

export const TAMANHO_DA_PAGINA_DA_BUSCA = 20;

const TERMO_MINIMO = 2;
const TERMO_MAXIMO = 80;

export function termoDaBuscaNaCentral(texto: string): string | null {
  const termo = texto.trim().replace(/\s+/g, ' ');
  return termo.length < TERMO_MINIMO ? null : termo.slice(0, TERMO_MAXIMO);
}

export function ehTipoDaBuscaNaCentral(tipo: string): tipo is TipoDaBuscaNaCentral {
  return TIPOS_DA_BUSCA_NA_CENTRAL.some((conhecido) => conhecido === tipo);
}
