import type { Cabecas } from '../compartilhado/cabecas.ts';
import { marcar } from '../compartilhado/marca.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { somarCabecas } from './composicaoDoLote.ts';
import { origemDaConta, type OrigemDoPeso, type PesoMedio } from './pesoMedio.ts';

export type ParcelaDoPesoMedio = { readonly cabecas: Cabecas; readonly pesoMedio: PesoMedio };

export type PesoMedioPonderado = {
  readonly cabecas: Cabecas;
  readonly quilosDePesoVivo: number;
  readonly pesoMedio: PesoMedio;
};

export type ErroDePesoMedioPonderado = { readonly codigo: 'sem_cabecas' };

export function pesoMedioPonderado(
  parcelas: ReadonlyArray<ParcelaDoPesoMedio>,
): Resultado<PesoMedioPonderado, ErroDePesoMedioPonderado> {
  const [primeira, ...demais] = parcelas.filter((parcela) => parcela.cabecas > 0);
  if (primeira === undefined) {
    return falha({ codigo: 'sem_cabecas' });
  }
  const comCabecas = [primeira, ...demais];
  const cabecas = somarCabecas(comCabecas);
  const quilosDePesoVivo = comCabecas.reduce((total, parcela) => total + parcela.cabecas * parcela.pesoMedio.quilos, 0);
  const origem = origemDaConta(primeira.pesoMedio.origem, ...demais.map((parcela) => parcela.pesoMedio.origem));
  return sucesso({
    cabecas,
    quilosDePesoVivo,
    pesoMedio: marcar<{ readonly quilos: number; readonly origem: OrigemDoPeso }, 'PesoMedio'>({
      quilos: quilosDePesoVivo / cabecas,
      origem,
    }),
  });
}
