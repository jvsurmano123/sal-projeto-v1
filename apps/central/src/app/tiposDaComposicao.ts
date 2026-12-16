import type { ExemplosDoConsultor } from '../funcionalidades/consultor/portas.ts';
import type { ExemplosDaFazenda } from '../funcionalidades/fazenda-do-dono/portas.ts';
import type { ExemplosDaGestao } from '../funcionalidades/gestao-regional/portas.ts';

export type ExemplosDaCentral = {
  readonly consultor: ExemplosDoConsultor;
  readonly fazenda: ExemplosDaFazenda;
  readonly gestao: ExemplosDaGestao;
};
