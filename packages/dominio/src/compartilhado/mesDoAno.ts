import { marcar, type Marca } from './marca.ts';
import { criarNumeroMarcado, type ErroDeNumero, type RegraDoNumero } from './numeroMarcado.ts';
import type { Resultado } from './resultado.ts';

export const MESES_DO_ANO = 12;

export type MesDoAno = Marca<number, 'MesDoAno'>;

export type ErroDeMesDoAno = ErroDeNumero<'mes_do_ano_invalido'>;

export const ehMesDoAno: RegraDoNumero = (informado) =>
  Number.isInteger(informado) && informado >= 1 && informado <= MESES_DO_ANO;

export function criarMesDoAno(informado: number): Resultado<MesDoAno, ErroDeMesDoAno> {
  return criarNumeroMarcado<'MesDoAno', 'mes_do_ano_invalido'>(informado, ehMesDoAno, 'mes_do_ano_invalido');
}

export function mesDepoisDe(mesInicial: MesDoAno, meses: number): MesDoAno {
  return marcar<number, 'MesDoAno'>(((mesInicial - 1 + meses) % MESES_DO_ANO) + 1);
}
