import type { Marca } from './marca';
import { criarNumeroMarcado, type ErroDeNumero, type RegraDoNumero } from './numeroMarcado';
import type { Resultado } from './resultado';

export const MESES_DO_ANO = 12;

export type MesDoAno = Marca<number, 'MesDoAno'>;

export type ErroDeMesDoAno = ErroDeNumero<'mes_do_ano_invalido'>;

export const ehMesDoAno: RegraDoNumero = (informado) =>
  Number.isInteger(informado) && informado >= 1 && informado <= MESES_DO_ANO;

export function criarMesDoAno(informado: number): Resultado<MesDoAno, ErroDeMesDoAno> {
  return criarNumeroMarcado<'MesDoAno', 'mes_do_ano_invalido'>(informado, ehMesDoAno, 'mes_do_ano_invalido');
}
