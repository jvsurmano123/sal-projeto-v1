import type { ExemplosDaFazenda } from '../funcionalidades/fazenda-do-dono/portas.ts';
import { exemplosDaCentral } from './composicaoDeExemplo';

export type ExemplosDoCenario = { readonly fazenda?: Partial<ExemplosDaFazenda> };

export function exemplosDoCenario(cenario: ExemplosDoCenario) {
  return cenario.fazenda === undefined
    ? exemplosDaCentral
    : { ...exemplosDaCentral, fazenda: { ...exemplosDaCentral.fazenda, ...cenario.fazenda } };
}
