export const LOGICA_MAIOR_E_MELHOR = 'Maior é melhor';
export const LOGICA_MENOR_E_MELHOR = 'Menor é melhor';
export const LOGICA_PERTO_E_MELHOR = 'Perto é melhor';

export type FaixasDoSemaforo = { readonly ok: number; readonly atencao: number };

export type EstadoDoSemaforoDaMeta = 'ok' | 'warning' | 'danger' | 'estimated';

export type SemaforoDaMeta = {
  readonly estado: EstadoDoSemaforoDaMeta;
  readonly palavra: string;
};

export type RealizadoMensal = {
  readonly serie: ReadonlyArray<number | null>;
  readonly temBase: boolean;
  readonly acumulado: number | null;
};

export type EntradaDoSemaforoDaMeta = {
  readonly realizado: number | null;
  readonly meta: number | null;
  readonly faixas: FaixasDoSemaforo;
  readonly logica: string;
};

export type EntradaDaSugestaoDaMeta = {
  readonly historico: ReadonlyArray<number | null>;
  readonly referenciaMaxima: number | null;
};

type BaseDoSemaforo = { readonly realizado: number; readonly meta: number };

const CEM_POR_CENTO = 100;

const PALAVRA_POR_ESTADO: Readonly<Record<EstadoDoSemaforoDaMeta, string>> = {
  ok: 'Na meta',
  warning: 'Atenção',
  danger: 'Crítico',
  estimated: 'Sem base para o semáforo',
};

const FAIXAS_DA_LOGICA = {
  [LOGICA_MAIOR_E_MELHOR]: { ok: 100, atencao: 80 },
  [LOGICA_MENOR_E_MELHOR]: { ok: 100, atencao: 150 },
  [LOGICA_PERTO_E_MELHOR]: { ok: 90, atencao: 75 },
} as const;

function comBase(meses: ReadonlyArray<number | null>): ReadonlyArray<number> {
  return meses.filter((mes): mes is number => mes !== null && Number.isFinite(mes));
}

function media(valores: ReadonlyArray<number>): number {
  return valores.reduce((soma, valor) => soma + valor, 0) / valores.length;
}

function baseDoSemaforo(realizado: number | null, meta: number | null): BaseDoSemaforo | null {
  if (realizado === null || !Number.isFinite(realizado) || meta === null || meta <= 0) return null;
  return { realizado, meta };
}

function estadoDaRazao(razao: number, faixas: FaixasDoSemaforo): EstadoDoSemaforoDaMeta {
  if (razao >= faixas.ok) return 'ok';
  if (razao >= faixas.atencao) return 'warning';
  return 'danger';
}

function estadoPerto(realizado: number, meta: number, faixas: FaixasDoSemaforo): EstadoDoSemaforoDaMeta {
  const distancia = (Math.abs(realizado - meta) / meta) * CEM_POR_CENTO;
  if (distancia <= CEM_POR_CENTO - faixas.ok) return 'ok';
  if (distancia <= CEM_POR_CENTO - faixas.atencao) return 'warning';
  return 'danger';
}

function estadoDaRazaoInversa(realizado: number, meta: number, faixas: FaixasDoSemaforo): EstadoDoSemaforoDaMeta {
  if (realizado <= 0) return 'ok';
  const razao = (meta / realizado) * CEM_POR_CENTO;
  if (razao >= faixas.ok) return 'ok';
  return razao >= (CEM_POR_CENTO / faixas.atencao) * CEM_POR_CENTO ? 'warning' : 'danger';
}

function comPalavra(estado: EstadoDoSemaforoDaMeta): SemaforoDaMeta {
  return { estado, palavra: PALAVRA_POR_ESTADO[estado] };
}

export function realizadoMensal(meses: ReadonlyArray<number | null>): RealizadoMensal {
  const mesesComBase = comBase(meses);
  return {
    serie: [...meses],
    temBase: mesesComBase.length > 0,
    acumulado: mesesComBase.length === 0 ? null : media(mesesComBase),
  };
}

export function faixasDaLogica(logica: string): FaixasDoSemaforo {
  if (logica === LOGICA_MENOR_E_MELHOR) return FAIXAS_DA_LOGICA[LOGICA_MENOR_E_MELHOR];
  if (logica === LOGICA_PERTO_E_MELHOR) return FAIXAS_DA_LOGICA[LOGICA_PERTO_E_MELHOR];
  return FAIXAS_DA_LOGICA[LOGICA_MAIOR_E_MELHOR];
}

export function semaforoDaMeta({ realizado, meta, faixas, logica }: EntradaDoSemaforoDaMeta): SemaforoDaMeta {
  const base = baseDoSemaforo(realizado, meta);
  if (base === null) return comPalavra('estimated');
  if (logica === LOGICA_MENOR_E_MELHOR) {
    return comPalavra(estadoDaRazaoInversa(base.realizado, base.meta, faixas));
  }
  if (logica === LOGICA_PERTO_E_MELHOR) return comPalavra(estadoPerto(base.realizado, base.meta, faixas));
  return comPalavra(estadoDaRazao((base.realizado / base.meta) * CEM_POR_CENTO, faixas));
}

export function sugestaoDaMeta({ historico, referenciaMaxima }: EntradaDaSugestaoDaMeta): number | null {
  const historicoComBase = comBase(historico);
  if (historicoComBase.length > 0) return media(historicoComBase);
  return referenciaMaxima;
}

export function numeroDaMeta(valor: string): number | null {
  const limpo = valor.includes(',') ? valor.replace(/\./g, '').replace(',', '.') : valor;
  const numero = Number(limpo);
  return /^-?\d+(\.\d+)?$/.test(limpo) && Number.isFinite(numero) ? numero : null;
}
