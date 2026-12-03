import { comporServidorPublico } from './composicao.ts';
import { criarManipuladorPublico, type DefinicaoDaFuncaoPublica } from './manipuladorPublico.ts';

export function servirFuncaoPublica<Entrada, Saida>(definicao: DefinicaoDaFuncaoPublica<Entrada, Saida>): void {
  Deno.serve(criarManipuladorPublico(definicao, comporServidorPublico()));
}
