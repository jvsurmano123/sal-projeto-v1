import { comporServidor } from './composicao.ts';
import { criarManipulador, type DefinicaoDaFuncao } from './manipulador.ts';

export type { ContextoDaRequisicao, DefinicaoDaFuncao, ExecutarFuncao } from './manipulador.ts';
export { falhaNaFuncao, type FalhaNaFuncao, type TipoDeFalha } from './resposta.ts';

export function servirFuncao<Entrada, Saida>(definicao: DefinicaoDaFuncao<Entrada, Saida>): void {
  Deno.serve(criarManipulador(definicao, comporServidor()));
}
