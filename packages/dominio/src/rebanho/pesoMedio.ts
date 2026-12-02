import { marcar, type Marca } from '../compartilhado/marca.ts';
import { ehPositivo } from '../compartilhado/numeroMarcado.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

const ORIGENS_DO_PESO = ['pesagem', 'estimado'] as const;

export type OrigemDoPeso = (typeof ORIGENS_DO_PESO)[number];

export type PesoMedio = Marca<{ readonly quilos: number; readonly origem: OrigemDoPeso }, 'PesoMedio'>;

export type ErroDePesoMedio =
  | { readonly codigo: 'peso_medio_invalido'; readonly informado: number }
  | { readonly codigo: 'origem_do_peso_invalida'; readonly informado: string };

export function criarPesoMedio(quilos: number, origemInformada: string): Resultado<PesoMedio, ErroDePesoMedio> {
  if (!ehPositivo(quilos)) {
    return falha({ codigo: 'peso_medio_invalido', informado: quilos });
  }
  const origem = ORIGENS_DO_PESO.find((conhecida) => conhecida === origemInformada);
  if (origem === undefined) {
    return falha({ codigo: 'origem_do_peso_invalida', informado: origemInformada });
  }
  return sucesso(marcar<{ readonly quilos: number; readonly origem: OrigemDoPeso }, 'PesoMedio'>({ quilos, origem }));
}

export function origemDaConta(primeira: OrigemDoPeso, ...demais: readonly OrigemDoPeso[]): OrigemDoPeso {
  return [primeira, ...demais].includes('estimado') ? 'estimado' : 'pesagem';
}
