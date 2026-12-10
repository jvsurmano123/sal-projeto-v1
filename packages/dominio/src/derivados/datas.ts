import { criarDiaDaFazenda, type DiaDaFazenda } from '../compartilhado/datas.ts';
import { ErroInterno } from '../compartilhado/erroInterno.ts';
import type { TrimestreDaFazenda } from './tipos.ts';

export const DIAS_SEM_LANCAMENTO_PADRAO = 5;
export const DIAS_DO_LEMBRETE_DO_NPS = 7;

const INICIO_DO_ANO = 0;
const FIM_DO_ANO = 4;
const INICIO_DO_MES = 5;
const FIM_DO_MES = 7;
const INICIO_DO_DIA = 8;
const FIM_DO_DIA = 10;
const TAMANHO_DO_MES = 2;
const MESES_POR_TRIMESTRE = 3;
const PRIMEIRO_MES_DO_ANO = 1;
const PRIMEIRO_DIA_DO_TRIMESTRE = '01';

export function formatarDiaBrasileiro(dia: DiaDaFazenda): string {
  const ano = dia.slice(INICIO_DO_ANO, FIM_DO_ANO);
  const mes = dia.slice(INICIO_DO_MES, FIM_DO_MES);
  const diaDoMes = dia.slice(INICIO_DO_DIA, FIM_DO_DIA);
  return `${diaDoMes}/${mes}/${ano}`;
}

export function trimestreDaFazenda(dia: DiaDaFazenda): TrimestreDaFazenda {
  const ano = dia.slice(INICIO_DO_ANO, FIM_DO_ANO);
  const mes = Number(dia.slice(INICIO_DO_MES, FIM_DO_MES));
  const numero = Math.ceil(mes / MESES_POR_TRIMESTRE);
  const primeiroMes = (numero - 1) * MESES_POR_TRIMESTRE + PRIMEIRO_MES_DO_ANO;
  const mesDoInicio = String(primeiroMes).padStart(TAMANHO_DO_MES, '0');
  const inicio = criarDiaDaFazenda(`${ano}-${mesDoInicio}-${PRIMEIRO_DIA_DO_TRIMESTRE}`);
  if (!inicio.ok) throw new ErroInterno(`trimestre sem dia inicial válido: ${dia}`);
  return { trimestre: `${ano}-T${String(numero)}`, inicio: inicio.valor };
}
