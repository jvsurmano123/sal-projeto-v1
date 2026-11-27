import type {
  EntradaPlanejada,
  MesDoCronograma,
  NumerosDoSistemaNoMes,
  SistemaTerminacao,
} from '../types';

/**
 * Regras de cálculo do Plano tático (issue #135, GLOSSARY.md).
 *
 * Módulo puro: sem React nem Supabase. Datas são dias de calendário
 * AAAA-MM-DD e a aritmética é feita em UTC, sem depender do fuso do aparelho.
 */

const MS_POR_DIA = 86_400_000;

/** Número do dia (dias desde 1970-01-01) de um AAAA-MM-DD. */
function numeroDoDia(dia: string): number {
  const [a, m, d] = dia.split('-').map(Number);
  return Math.round(Date.UTC(a, m - 1, d) / MS_POR_DIA);
}

/** AAAA-MM-DD de um número de dia; `''` se não couber no calendário (nunca lança). */
function diaDoNumero(n: number): string {
  const data = new Date(n * MS_POR_DIA);
  const ano = data.getUTCFullYear();
  if (!(ano >= 0 && ano <= 9999)) return '';
  return data.toISOString().slice(0, 10);
}

/** AAAA-MM-DD + `n` dias de calendário; `''` se o resultado for impossível. */
export function somarDias(dia: string, n: number): string {
  return diaDoNumero(numeroDoDia(dia) + n);
}

/** AAAA-MM + `n` meses. */
export function deslocarMes(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/** AAAA-MM-DD → AAAA-MM. */
export function mesDe(dia: string): string {
  return dia.slice(0, 7);
}

/** A entrada entra nas contas? Só a cancelada fica de fora. */
export function entradaContaNoPlano(e: Pick<EntradaPlanejada, 'situacao'>): boolean {
  return e.situacao !== 'cancelada';
}

/** Data de entrada usada nas contas: a real, se realizada; senão a planejada. */
export function dataEfetivaDeEntrada(
  e: Pick<EntradaPlanejada, 'situacao' | 'data_entrada' | 'data_entrada_real'>,
): string {
  return e.situacao === 'realizada' && e.data_entrada_real ? e.data_entrada_real : e.data_entrada;
}

/** Cabeças usadas nas contas: as reais, se realizada; senão as planejadas. */
export function cabecasEfetivas(
  e: Pick<EntradaPlanejada, 'situacao' | 'cabecas' | 'cabecas_reais'>,
): number {
  return e.situacao === 'realizada' && e.cabecas_reais != null ? e.cabecas_reais : e.cabecas;
}

/** Saída para abate: data de entrada (dia zero) + dias de terminação. */
export function dataDeSaida(
  e: Pick<EntradaPlanejada, 'situacao' | 'data_entrada' | 'data_entrada_real' | 'dias'>,
): string {
  return somarDias(dataEfetivaDeEntrada(e), e.dias);
}

/** Peso de saída previsto por cabeça (kg) = peso de entrada + GMD × dias; null se faltar dado. */
export function pesoDeSaidaPrevisto(
  e: Pick<EntradaPlanejada, 'peso_entrada_kg' | 'gmd_kg' | 'dias'>,
): number | null {
  if (e.peso_entrada_kg == null || e.gmd_kg == null) return null;
  return e.peso_entrada_kg + e.gmd_kg * e.dias;
}

/** @ previstas por cabeça = peso de saída ÷ 30; null se faltar dado. */
export function arrobasPorCabeca(
  e: Pick<EntradaPlanejada, 'peso_entrada_kg' | 'gmd_kg' | 'dias'>,
): number | null {
  const peso = pesoDeSaidaPrevisto(e);
  return peso == null ? null : peso / 30;
}

/** @ previstas da entrada = @ por cabeça × cabeças efetivas; null se faltar dado. */
export function arrobasTotais(
  e: Pick<
    EntradaPlanejada,
    'peso_entrada_kg' | 'gmd_kg' | 'dias' | 'situacao' | 'cabecas' | 'cabecas_reais'
  >,
): number | null {
  const porCabeca = arrobasPorCabeca(e);
  return porCabeca == null ? null : porCabeca * cabecasEfetivas(e);
}

export interface DadosDoCronograma {
  entradas: ReadonlyArray<EntradaPlanejada>;
  sistemas: ReadonlyArray<SistemaTerminacao>;
  /** Primeiro mês, AAAA-MM. */
  inicio: string;
  /** Quantos meses a partir de `inicio`. */
  meses: number;
  /** Se informado, só as entradas deste sistema contam. */
  sistemaId?: string | null;
}

/**
 * Cronograma de abates mês a mês.
 *
 * Uma cabeça está em terminação no dia D se entrada ≤ D < saída. Por mês:
 * entram (entrada no mês), saem (saída no mês), em terminação no último dia
 * e, por sistema, o pico diário e o alerta de capacidade.
 */
export function cronogramaMensal(dados: DadosDoCronograma): MesDoCronograma[] {
  const { entradas, sistemas, inicio, meses, sistemaId } = dados;
  if (meses <= 0) return [];

  const listaDeMeses = Array.from({ length: meses }, (_, i) => deslocarMes(inicio, i));
  const indiceDoMes = new Map(listaDeMeses.map((m, i) => [m, i]));
  const primeiroDia = numeroDoDia(`${listaDeMeses[0]}-01`);
  const diaAposOFim = numeroDoDia(`${deslocarMes(inicio, meses)}-01`);
  const totalDeDias = diaAposOFim - primeiroDia;

  // Último dia (índice no período) de cada mês.
  const fimDoMes = listaDeMeses.map(
    (m) => numeroDoDia(`${deslocarMes(m, 1)}-01`) - 1 - primeiroDia,
  );

  const capacidadePorSistema = new Map(sistemas.map((s) => [s.id, s.capacidade]));

  interface Acumulado {
    entram: number[];
    saem: number[];
    /** Variação diária de cabeças em terminação (soma prefixada = efetivo do dia). */
    variacao: number[];
  }
  const porSistema = new Map<string, Acumulado>();
  const acumuladoDe = (id: string): Acumulado => {
    let a = porSistema.get(id);
    if (!a) {
      a = {
        entram: new Array(meses).fill(0),
        saem: new Array(meses).fill(0),
        variacao: new Array(totalDeDias + 1).fill(0),
      };
      porSistema.set(id, a);
    }
    return a;
  };

  for (const e of entradas) {
    if (!entradaContaNoPlano(e)) continue;
    if (sistemaId && e.sistema_id !== sistemaId) continue;
    const cabecas = cabecasEfetivas(e);
    const diaEntrada = dataEfetivaDeEntrada(e);
    const diaSaida = dataDeSaida(e);
    const nEntrada = numeroDoDia(diaEntrada) - primeiroDia;
    const nSaida = numeroDoDia(diaSaida) - primeiroDia;
    // Linha com data ou dias impossíveis: fica fora das contas, sem derrubar a tela.
    if (!diaSaida || Number.isNaN(nEntrada)) continue;
    // Fora do período por completo: não contribui com nada.
    if (nSaida < 0 || nEntrada >= totalDeDias) continue;

    const a = acumuladoDe(e.sistema_id);
    const iEntrada = indiceDoMes.get(mesDe(diaEntrada));
    if (iEntrada !== undefined) a.entram[iEntrada] += cabecas;
    const iSaida = indiceDoMes.get(mesDe(diaSaida));
    if (iSaida !== undefined) a.saem[iSaida] += cabecas;

    // Intervalo [entrada, saída) recortado ao período.
    const de = Math.max(nEntrada, 0);
    const ate = Math.min(nSaida, totalDeDias);
    if (de < ate) {
      a.variacao[de] += cabecas;
      a.variacao[ate] -= cabecas;
    }
  }

  // Sistemas na ordem do cadastro; desconhecidos (sem cadastro) no fim.
  const ordem = [
    ...sistemas.map((s) => s.id).filter((id) => porSistema.has(id)),
    ...[...porSistema.keys()].filter((id) => !capacidadePorSistema.has(id)),
  ];

  const resultado: MesDoCronograma[] = listaDeMeses.map((mes) => ({
    mes,
    entram: 0,
    saem: 0,
    emTerminacao: 0,
    porSistema: {},
    acimaDaCapacidade: false,
  }));

  for (const id of ordem) {
    const a = porSistema.get(id)!;
    const capacidade = capacidadePorSistema.get(id) ?? null;
    let efetivo = 0;
    let dia = 0;
    for (let i = 0; i < meses; i++) {
      let pico = 0;
      for (; dia <= fimDoMes[i]; dia++) {
        efetivo += a.variacao[dia];
        if (efetivo > pico) pico = efetivo;
      }
      const numeros: NumerosDoSistemaNoMes = {
        entram: a.entram[i],
        saem: a.saem[i],
        emTerminacao: efetivo,
        pico,
        capacidade,
        acimaDaCapacidade: capacidade != null && pico > capacidade,
      };
      if (numeros.entram === 0 && numeros.saem === 0 && numeros.emTerminacao === 0 && pico === 0) {
        continue;
      }
      const linha = resultado[i];
      linha.porSistema[id] = numeros;
      linha.entram += numeros.entram;
      linha.saem += numeros.saem;
      linha.emTerminacao += numeros.emTerminacao;
      if (numeros.acimaDaCapacidade) linha.acimaDaCapacidade = true;
    }
  }

  return resultado;
}
