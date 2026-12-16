import type { ExemplosDoConsultor } from '../funcionalidades/consultor/portas.ts';
import type { ExemplosDaFazenda } from '../funcionalidades/fazenda-do-dono/portas.ts';
import type { ExemplosDaGestao } from '../funcionalidades/gestao-regional/portas.ts';
import { exemplosDaCentral } from './composicaoDeExemplo';
import type { ExemplosDaCentral } from './tiposDaComposicao.ts';

export type ExemplosDoCenario = {
  readonly fazenda?: Partial<ExemplosDaFazenda>;
  readonly exemplosDaGestao?: Partial<ExemplosDaGestao>;
  readonly exemplosDoConsultor?: Partial<ExemplosDoConsultor>;
};

export function exemplosDoCenario(cenario: ExemplosDoCenario): ExemplosDaCentral {
  return {
    ...exemplosDaCentral,
    fazenda: { ...exemplosDaCentral.fazenda, ...cenario.fazenda },
    gestao: { ...exemplosDaCentral.gestao, ...cenario.exemplosDaGestao },
    consultor: { ...exemplosDaCentral.consultor, ...cenario.exemplosDoConsultor },
  };
}
