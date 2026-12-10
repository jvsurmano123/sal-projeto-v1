const MESES_DO_ANO = 12;
const GRAMAS_POR_KG = 1000;
const CENTAVOS_POR_REAL = 100;
const MILISSEGUNDOS_POR_DIA = 86_400_000;
const TAMANHO_DO_DIA = 10;

export type NecessidadePorInsumo = Readonly<Record<string, ReadonlyArray<number>>>;

export type CompraDoInsumo =
  | { readonly situacao: 'saldo_desconhecido' }
  | { readonly situacao: 'sem_furo' }
  | { readonly situacao: 'compra'; readonly furaEm: string; readonly comprarAte: string };

type CabecasProjetadas = ReadonlyArray<Readonly<Record<string, number>>>;

type IngredienteDaProjecao = { readonly insumoId: string; readonly inclusao: number };

type Parcela = { readonly insumoId: string; readonly mes: number; readonly kg: number };

type Acumulador = Map<string, number[]>;

const KG_POR_UNIDADE: Readonly<Record<string, number>> = { kg: 1, g: 1 / GRAMAS_POR_KG };

function diaDoCalendario(dia: string): number {
  return Date.parse(`${dia}T00:00:00Z`) / MILISSEGUNDOS_POR_DIA;
}

function textoDoDia(dia: number): string {
  return new Date(dia * MILISSEGUNDOS_POR_DIA).toISOString().slice(0, TAMANHO_DO_DIA);
}

function primeiroDiaDoMes(ano: number, mes: number): number {
  return Date.UTC(ano, mes, 1) / MILISSEGUNDOS_POR_DIA;
}

function ultimoDiaDoMes(ano: number, mes: number): number {
  return Date.UTC(ano, mes + 1, 0) / MILISSEGUNDOS_POR_DIA;
}

function diasDoMes(ano: number, mes: number): number {
  return ultimoDiaDoMes(ano, mes) - primeiroDiaDoMes(ano, mes) + 1;
}

function mesDoAno(mes: number): boolean {
  return Number.isInteger(mes) && mes >= 0 && mes < MESES_DO_ANO;
}

function mesesZerados(): number[] {
  return Array.from({ length: MESES_DO_ANO }, () => 0);
}

function acumular(acumulador: Acumulador, parcela: Parcela): void {
  if (!mesDoAno(parcela.mes)) return;
  const meses = acumulador.get(parcela.insumoId) ?? mesesZerados();
  meses[parcela.mes] = (meses[parcela.mes] ?? 0) + parcela.kg;
  acumulador.set(parcela.insumoId, meses);
}

function cabecasDoMes(cabecas: CabecasProjetadas, mes: number, categoria: string): number {
  return cabecas[mes]?.[categoria] ?? 0;
}

function repartirPelaFormula(
  acumulador: Acumulador,
  parcela: Parcela,
  formula: ReadonlyArray<IngredienteDaProjecao> | undefined,
): void {
  if (formula === undefined || formula.length === 0) {
    acumular(acumulador, parcela);
    return;
  }
  for (const ingrediente of formula) {
    acumular(acumulador, { insumoId: ingrediente.insumoId, mes: parcela.mes, kg: parcela.kg * ingrediente.inclusao });
  }
}

export function necessidadeDoPan(entrada: {
  readonly ano: number;
  readonly itens: ReadonlyArray<{
    readonly categoria: string;
    readonly mes: number;
    readonly gramasPorCabecaDia: number;
    readonly suplementoId: string;
  }>;
  readonly cabecas: CabecasProjetadas;
  readonly formulas: Readonly<Record<string, ReadonlyArray<IngredienteDaProjecao>>>;
}): NecessidadePorInsumo {
  const acumulador: Acumulador = new Map();
  for (const item of entrada.itens) {
    const cabecas = cabecasDoMes(entrada.cabecas, item.mes, item.categoria);
    const kg = (item.gramasPorCabecaDia * cabecas * diasDoMes(entrada.ano, item.mes)) / GRAMAS_POR_KG;
    const parcela = { insumoId: item.suplementoId, mes: item.mes, kg };
    repartirPelaFormula(acumulador, parcela, entrada.formulas[item.suplementoId]);
  }
  return Object.fromEntries(acumulador);
}

function diasDaFaseNoMes(fase: { readonly inicio: string; readonly fim: string }, ano: number, mes: number): number {
  const primeiro = Math.max(diaDoCalendario(fase.inicio), primeiroDiaDoMes(ano, mes));
  const ultimo = Math.min(diaDoCalendario(fase.fim), ultimoDiaDoMes(ano, mes));
  const dias = ultimo - primeiro + 1;
  return dias > 0 ? dias : 0;
}

export function necessidadeDaDieta(entrada: {
  readonly ano: number;
  readonly fases: ReadonlyArray<{
    readonly insumoId: string;
    readonly kgPorCabecaDia: number;
    readonly cabecas: number;
    readonly inicio: string;
    readonly fim: string;
  }>;
}): NecessidadePorInsumo {
  const acumulador: Acumulador = new Map();
  for (const fase of entrada.fases) {
    const kgPorDia = fase.kgPorCabecaDia * fase.cabecas;
    for (let mes = 0; mes < MESES_DO_ANO; mes += 1) {
      const dias = diasDaFaseNoMes(fase, entrada.ano, mes);
      if (dias > 0) acumular(acumulador, { insumoId: fase.insumoId, mes, kg: kgPorDia * dias });
    }
  }
  return Object.fromEntries(acumulador);
}

export function necessidadeDosTratos(entrada: {
  readonly ano: number;
  readonly operacoes: ReadonlyArray<{
    readonly insumoId: string;
    readonly doseKgHa: number;
    readonly areaHa: number;
    readonly mes: number;
  }>;
}): NecessidadePorInsumo {
  const acumulador: Acumulador = new Map();
  for (const operacao of entrada.operacoes) {
    acumular(acumulador, { insumoId: operacao.insumoId, mes: operacao.mes, kg: operacao.doseKgHa * operacao.areaHa });
  }
  return Object.fromEntries(acumulador);
}

function kgDaUnidade(unidade: string): number | null {
  const normalizada = unidade.trim().toLowerCase();
  return Object.hasOwn(KG_POR_UNIDADE, normalizada) ? (KG_POR_UNIDADE[normalizada] ?? null) : null;
}

export function necessidadeDoSanitario(entrada: {
  readonly ano: number;
  readonly itens: ReadonlyArray<{
    readonly insumoId: string;
    readonly categoria: string;
    readonly mes: number;
    readonly dose: number;
    readonly unidade: string;
  }>;
  readonly cabecas: CabecasProjetadas;
}): { readonly necessidade: NecessidadePorInsumo; readonly semConversao: ReadonlyArray<string> } {
  const acumulador: Acumulador = new Map();
  const semConversao = new Set<string>();
  for (const item of entrada.itens) {
    const fator = kgDaUnidade(item.unidade);
    if (fator === null) {
      semConversao.add(item.insumoId);
      continue;
    }
    const cabecas = cabecasDoMes(entrada.cabecas, item.mes, item.categoria);
    acumular(acumulador, { insumoId: item.insumoId, mes: item.mes, kg: item.dose * cabecas * fator });
  }
  return { necessidade: Object.fromEntries(acumulador), semConversao: [...semConversao] };
}

export function somarNecessidades(...fontes: ReadonlyArray<NecessidadePorInsumo>): NecessidadePorInsumo {
  const acumulador: Acumulador = new Map();
  for (const fonte of fontes) {
    for (const [insumoId, meses] of Object.entries(fonte)) {
      meses.forEach((kg, mes) => {
        acumular(acumulador, { insumoId, mes, kg });
      });
    }
  }
  return Object.fromEntries(acumulador);
}

function diasAteFurar(folga: number, consumoDiario: number): number | null {
  return consumoDiario > 0 ? Math.floor(folga / consumoDiario) + 1 : null;
}

function diaDoFuro(entrada: {
  readonly ano: number;
  readonly saldoKg: number;
  readonly necessidadeKg: ReadonlyArray<number>;
  readonly estoqueSegurancaKg: number;
  readonly primeiroConsumo: number;
}): number | null {
  let saldo = entrada.saldoKg;
  for (let mes = 0; mes < MESES_DO_ANO; mes += 1) {
    const primeiro = Math.max(primeiroDiaDoMes(entrada.ano, mes), entrada.primeiroConsumo);
    const dias = ultimoDiaDoMes(entrada.ano, mes) - primeiro + 1;
    if (dias <= 0) continue;
    const consumoDiario = (entrada.necessidadeKg[mes] ?? 0) / diasDoMes(entrada.ano, mes);
    const ate = diasAteFurar(saldo - entrada.estoqueSegurancaKg, consumoDiario);
    if (ate !== null && ate <= dias) return primeiro + ate - 1;
    saldo -= consumoDiario * dias;
  }
  return null;
}

function compraNoDia(furo: number, prazoEntregaDias: number): CompraDoInsumo {
  return { situacao: 'compra', furaEm: textoDoDia(furo), comprarAte: textoDoDia(furo - prazoEntregaDias) };
}

export function compraDoInsumo(entrada: {
  readonly ano: number;
  readonly hoje: string;
  readonly saldoKg: number | null;
  readonly necessidadeKg: ReadonlyArray<number>;
  readonly estoqueSegurancaKg: number;
  readonly prazoEntregaDias: number;
}): CompraDoInsumo {
  if (entrada.saldoKg === null) return { situacao: 'saldo_desconhecido' };
  const hoje = diaDoCalendario(entrada.hoje);
  if (entrada.saldoKg < entrada.estoqueSegurancaKg) return compraNoDia(hoje, entrada.prazoEntregaDias);
  const furo = diaDoFuro({ ...entrada, saldoKg: entrada.saldoKg, primeiroConsumo: hoje + 1 });
  return furo === null ? { situacao: 'sem_furo' } : compraNoDia(furo, entrada.prazoEntregaDias);
}

function emReais(kg: number, precoKg: number): number {
  return Math.round(kg * precoKg * CENTAVOS_POR_REAL) / CENTAVOS_POR_REAL;
}

export function desembolsoMensal(
  necessidadeKg: ReadonlyArray<number>,
  precoKg: number | null,
): ReadonlyArray<number | null> {
  return necessidadeKg.map((kg) => (precoKg === null ? null : emReais(kg, precoKg)));
}
