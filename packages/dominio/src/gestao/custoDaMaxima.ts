import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export type TempoPadraoDaEntrega = { readonly rotulo: string; readonly horas: string };

export const ROTULO_DO_TEMPO_PADRAO_POR_TIPO: Readonly<Record<string, string>> = {
  pan: 'pan',
  relatorio_visita: 'relatório de visita',
  planejamento_alimentar: 'planejamento alimentar',
  fechamento_consumo: 'fechamento mensal',
};

export type ParcelaDoCustoDaMaxima = { readonly horas: number; readonly custoDasHoras: number | null };

export type BaseDoCustoDaMaxima = {
  readonly parcelas: ReadonlyArray<ParcelaDoCustoDaMaxima>;
  readonly despesasAbsorvidas: number | null;
};

const CENTAVOS_POR_REAL = 100;
const POR_CENTO = 100;
const UMA_CASA_DECIMAL = 10;

function arredondarCentavos(valor: number) {
  return Math.round(valor * CENTAVOS_POR_REAL) / CENTAVOS_POR_REAL;
}

export function horasDoTempoPadrao(texto: string): number | null {
  const achado = /^\s*(\d+(?:[.,]\d+)?)\s*h\b/i.exec(texto);
  if (achado?.[1] === undefined) return null;
  const horas = Number(achado[1].replace(',', '.'));
  return Number.isFinite(horas) && horas >= 0 ? horas : null;
}

export function tempoPadraoPorTipoDeEntrega(tempos: ReadonlyArray<TempoPadraoDaEntrega>): ReadonlyMap<string, number> {
  const porTipo = new Map<string, number>();
  for (const [tipo, inicio] of Object.entries(ROTULO_DO_TEMPO_PADRAO_POR_TIPO)) {
    const tempo = tempos.find(({ rotulo }) => rotulo.trim().toLocaleLowerCase('pt-BR').startsWith(inicio));
    const horas = tempo === undefined ? null : horasDoTempoPadrao(tempo.horas);
    if (horas !== null) porTipo.set(tipo, horas);
  }
  return porTipo;
}

export function custoDaMaximaNoMes(base: BaseDoCustoDaMaxima): number | null {
  if (base.despesasAbsorvidas === null) return null;
  let total = 0;
  for (const { horas, custoDasHoras } of base.parcelas) {
    if (horas === 0) continue;
    if (custoDasHoras === null) return null;
    total += custoDasHoras;
  }
  return arredondarCentavos(total + base.despesasAbsorvidas);
}

export function margemDaMaxima(mensalidade: number | null, custo: number | null): number | null {
  if (mensalidade === null || custo === null) return null;
  return arredondarCentavos(mensalidade - custo);
}

export function percentualDaMargemDaMaxima(mensalidade: number | null, custo: number | null): number | null {
  const margem = margemDaMaxima(mensalidade, custo);
  if (margem === null || mensalidade === null || mensalidade === 0) return null;
  return Math.round((margem / mensalidade) * POR_CENTO * UMA_CASA_DECIMAL) / UMA_CASA_DECIMAL;
}

export const LIMITES_DA_CAPACIDADE_E_CUSTO_HORA = {
  capacidade: { minimo: 0, maximo: 400 },
  custo_hora: { minimo: 0, maximo: 10_000 },
} as const;

export type TipoDaDefinicaoDaEquipe = keyof typeof LIMITES_DA_CAPACIDADE_E_CUSTO_HORA;

export type RecusaDaDefinicaoDaEquipe =
  | { readonly codigo: 'acao_fora_do_papel_na_equipe' }
  | { readonly codigo: 'valor_fora_do_limite'; readonly campo: 'valor' };

const QUEM_DEFINE: Readonly<Record<TipoDaDefinicaoDaEquipe, ReadonlyArray<string>>> = {
  capacidade: ['gestor', 'diretoria', 'diretoria_tecnica'],
  custo_hora: ['diretoria', 'diretoria_tecnica'],
};

export function conferirDefinicaoDaCapacidadeECustoHora(
  papeisDoAutor: ReadonlyArray<string>,
  definicao: { readonly tipo: TipoDaDefinicaoDaEquipe; readonly valor: number },
): Resultado<null, RecusaDaDefinicaoDaEquipe> {
  if (!papeisDoAutor.some((papel) => QUEM_DEFINE[definicao.tipo].includes(papel))) {
    return falha({ codigo: 'acao_fora_do_papel_na_equipe' });
  }
  const { minimo, maximo } = LIMITES_DA_CAPACIDADE_E_CUSTO_HORA[definicao.tipo];
  if (!(definicao.valor > minimo && definicao.valor <= maximo)) {
    return falha({ codigo: 'valor_fora_do_limite', campo: 'valor' });
  }
  return sucesso(null);
}
