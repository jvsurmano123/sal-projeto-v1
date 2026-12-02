import type { Cabecas } from '../compartilhado/cabecas.ts';
import type { Hectares } from '../compartilhado/hectares.ts';
import { origemDaConta, type OrigemDoPeso, type PesoMedio } from '../rebanho/pesoMedio.ts';
import { emKgPvPorHa } from './capacidadeDeSuporte.ts';
import type { KgPvPorHa } from './kgPvPorHa.ts';

export type Carga = { readonly kgPvPorHa: KgPvPorHa; readonly origem: OrigemDoPeso };

export type CabecasCalculadas = { readonly cabecas: number; readonly origem: OrigemDoPeso };

export type GadoNoPasto = {
  readonly cabecas: Cabecas;
  readonly pesoMedio: PesoMedio;
  readonly areaEfetiva: Hectares;
};

export type SuporteNoPasto = {
  readonly suporte: KgPvPorHa;
  readonly areaEfetiva: Hectares;
  readonly pesoMedio: PesoMedio;
};

export type SaldoNoPasto = SuporteNoPasto & { readonly carga: Carga };

export function cargaDoPasto({ cabecas, pesoMedio, areaEfetiva }: GadoNoPasto): Carga {
  return { kgPvPorHa: emKgPvPorHa((cabecas * pesoMedio.quilos) / areaEfetiva), origem: pesoMedio.origem };
}

export function suporteEmCabecas({ suporte, areaEfetiva, pesoMedio }: SuporteNoPasto): CabecasCalculadas {
  return { cabecas: (suporte * areaEfetiva) / pesoMedio.quilos, origem: pesoMedio.origem };
}

export function saldoEmCabecas({ suporte, carga, areaEfetiva, pesoMedio }: SaldoNoPasto): CabecasCalculadas {
  return {
    cabecas: ((suporte - carga.kgPvPorHa) * areaEfetiva) / pesoMedio.quilos,
    origem: origemDaConta(carga.origem, pesoMedio.origem),
  };
}
