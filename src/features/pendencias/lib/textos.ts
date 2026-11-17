/** Textos de contagem das pendências (singular/plural). */

export function textoAguardando(n: number): string {
  return `${n} aguardando envio`;
}

export function textoComProblema(n: number): string {
  return `${n} com problema`;
}

export function textoLancamentos(n: number): string {
  return n === 1 ? '1 lançamento' : `${n} lançamentos`;
}
