import type { ExemplosDoAcesso } from '../funcionalidades/acesso/portas.ts';
import type { ExemplosDoConsultor } from '../funcionalidades/consultor/portas.ts';
import type { ExemplosDaFazenda } from '../funcionalidades/fazenda-do-dono/portas.ts';
import type { ExemplosDaGestao } from '../funcionalidades/gestao-regional/portas.ts';
import type { ExemplosDosPadroes } from '../funcionalidades/padroes-maxima/portas.ts';

export type ExemplosDaCentral = {
  readonly acesso: ExemplosDoAcesso;
  readonly consultor: ExemplosDoConsultor;
  readonly fazenda: ExemplosDaFazenda;
  readonly gestao: ExemplosDaGestao;
  readonly padroes: ExemplosDosPadroes;
};
