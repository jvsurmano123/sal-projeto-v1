import type { SistemaDaDietaDaTelaDeNutricao } from '@central/aplicacao';
import { somarDias } from '../fazendaDoDono/formatos.ts';
import { sistemasDaDietaPlanejada } from '../nutricaoDaPagina/dieta.ts';
import type { LinhaDoInsumo } from './linhasDaProjecaoDeInsumos.ts';

const PORCENTAGEM = 100;
const TAMANHO_DO_DIA = 10;
const DIA_ISO = /(?<ano>\d{4})-(?<mes>\d{2})-(?<dia>\d{2})/;
const DIA_BRASILEIRO = /(?<dia>\d{2})\/(?<mes>\d{2})\/(?<ano>\d{4})/;

export type FaseDaDietaProjetada = {
  readonly insumoId: string;
  readonly kgPorCabecaDia: number;
  readonly cabecas: number;
  readonly inicio: string;
  readonly fim: string;
};

export type DietaDaProjecao = {
  readonly fases: ReadonlyArray<FaseDaDietaProjetada>;
  readonly foraDaConta: ReadonlyArray<string>;
};

type Fase = SistemaDaDietaDaTelaDeNutricao['fases'][number];

function diaValido(partes: Readonly<Record<string, string>> | undefined): string | undefined {
  if (partes === undefined) return undefined;
  const texto = `${partes['ano'] ?? ''}-${partes['mes'] ?? ''}-${partes['dia'] ?? ''}`;
  const data = new Date(`${texto}T12:00:00Z`);
  return Number.isNaN(data.getTime()) || data.toISOString().slice(0, TAMANHO_DO_DIA) !== texto ? undefined : texto;
}

export function inicioDoPeriodo(periodo: string): string | undefined {
  const partes = DIA_ISO.exec(periodo)?.groups ?? DIA_BRASILEIRO.exec(periodo)?.groups;
  return diaValido(partes);
}

function normalizar(texto: string): string {
  return texto.trim().toLocaleLowerCase('pt-BR');
}

function insumoDoIngrediente(ingrediente: string, insumos: ReadonlyArray<LinhaDoInsumo>): string | undefined {
  const porId = insumos.find((insumo) => insumo.id === ingrediente);
  if (porId !== undefined) return porId.id;
  return insumos.find((insumo) => normalizar(insumo.nome) === normalizar(ingrediente))?.id;
}

type ContextoDoSistema = {
  readonly sistema: SistemaDaDietaDaTelaDeNutricao;
  readonly mapa: ReadonlyMap<string, string>;
};

function fasesDoIngrediente(contexto: ContextoDoSistema, fase: Fase, inicio: string): FaseDaDietaProjetada[] {
  const fim = somarDias(inicio, fase.dias - 1);
  return Object.entries(fase.composicaoPct).flatMap(([ingrediente, percentual]) => {
    const insumoId = contexto.mapa.get(ingrediente);
    if (insumoId === undefined || percentual <= 0) return [];
    const kgPorCabecaDia = (fase.kgPorCabecaDia * percentual) / PORCENTAGEM;
    return [{ insumoId, kgPorCabecaDia, cabecas: contexto.sistema.entradas, inicio, fim }];
  });
}

function fasesDoSistema(contexto: ContextoDoSistema, inicio: string): FaseDaDietaProjetada[] {
  const fases: FaseDaDietaProjetada[] = [];
  let dia = inicio;
  for (const fase of contexto.sistema.fases) {
    if (fase.dias > 0) fases.push(...fasesDoIngrediente(contexto, fase, dia));
    dia = somarDias(dia, Math.max(fase.dias, 0));
  }
  return fases;
}

function ingredientesDoSistema(sistema: SistemaDaDietaDaTelaDeNutricao): ReadonlyArray<string> {
  return [...new Set([...sistema.ingredientes, ...sistema.fases.flatMap((fase) => Object.keys(fase.composicaoPct))])];
}

function dietaDoSistema(
  sistema: SistemaDaDietaDaTelaDeNutricao,
  insumos: ReadonlyArray<LinhaDoInsumo>,
): DietaDaProjecao {
  const inicio = inicioDoPeriodo(sistema.periodo);
  if (inicio === undefined) return { fases: [], foraDaConta: [`Dieta "${sistema.nome}": período sem data de início`] };
  if (sistema.entradas <= 0) return { fases: [], foraDaConta: [`Dieta "${sistema.nome}": sem cabeças de entrada`] };
  const mapa = new Map<string, string>();
  const foraDaConta: string[] = [];
  for (const ingrediente of ingredientesDoSistema(sistema)) {
    const insumoId = insumoDoIngrediente(ingrediente, insumos);
    if (insumoId === undefined) foraDaConta.push(`Dieta "${sistema.nome}": ${ingrediente} sem insumo cadastrado`);
    else mapa.set(ingrediente, insumoId);
  }
  return { fases: fasesDoSistema({ sistema, mapa }, inicio), foraDaConta };
}

export function dietaDaProjecao(conteudo: unknown, insumos: ReadonlyArray<LinhaDoInsumo>): DietaDaProjecao {
  const doSistemas = sistemasDaDietaPlanejada(conteudo).map((sistema) => dietaDoSistema(sistema, insumos));
  return {
    fases: doSistemas.flatMap((dieta) => dieta.fases),
    foraDaConta: doSistemas.flatMap((dieta) => dieta.foraDaConta),
  };
}
