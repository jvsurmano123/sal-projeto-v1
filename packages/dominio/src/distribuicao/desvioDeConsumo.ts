const POR_CENTO = 100;
const GRAMAS_POR_QUILO = 1000;

export type DesvioDeConsumo = {
  readonly esperadoG: number;
  readonly realizadoG: number;
  readonly fracao: number;
  readonly percentual: number;
  readonly texto: string;
};

export function calcularDesvioDeConsumo(esperadoG: number, realizadoG: number): DesvioDeConsumo | null {
  if (!Number.isFinite(esperadoG) || !Number.isFinite(realizadoG) || esperadoG <= 0) return null;
  const fracao = (realizadoG - esperadoG) / esperadoG;
  const percentual = Number((fracao * POR_CENTO).toFixed(1));
  return {
    esperadoG,
    realizadoG,
    fracao,
    percentual,
    texto: `${fracao > 0 ? '+' : ''}${percentual.toFixed(1)}%`,
  };
}

export type EntradaDoDesvioDoLote = {
  readonly esperadoSacos: number;
  readonly realizadoSacos: number;
  readonly cabecas: number;
  readonly dias: number;
  readonly pesoDoSacoKg: number;
};

export type DesvioDoLote = {
  readonly esperadoG: number;
  readonly realizadoG: number;
  readonly desvio: DesvioDeConsumo;
};

export function calcularDesvioDoLote(entrada: EntradaDoDesvioDoLote): DesvioDoLote | null {
  const valores = [entrada.esperadoSacos, entrada.realizadoSacos, entrada.cabecas, entrada.dias, entrada.pesoDoSacoKg];
  if (!valores.every((valor) => Number.isFinite(valor))) return null;
  if (entrada.esperadoSacos <= 0 || entrada.cabecas <= 0 || entrada.dias <= 0 || entrada.pesoDoSacoKg <= 0) {
    return null;
  }
  const diasAnimal = entrada.cabecas * entrada.dias;
  const esperadoG = (entrada.esperadoSacos * entrada.pesoDoSacoKg * GRAMAS_POR_QUILO) / diasAnimal;
  const realizadoG = (entrada.realizadoSacos * entrada.pesoDoSacoKg * GRAMAS_POR_QUILO) / diasAnimal;
  const desvio = calcularDesvioDeConsumo(esperadoG, realizadoG);
  return desvio === null ? null : { esperadoG, realizadoG, desvio };
}
