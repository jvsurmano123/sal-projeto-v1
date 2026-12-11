import { comporFormulas, comporServidor } from '../_compartilhado/composicao.ts';
import { criarManipulador } from '../_compartilhado/manipulador.ts';
import { definirSalvarFormula } from './salvarFormula.ts';

Deno.serve(criarManipulador(definirSalvarFormula(comporFormulas()), comporServidor()));
