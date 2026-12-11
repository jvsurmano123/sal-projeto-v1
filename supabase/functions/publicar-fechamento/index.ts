import { comporFechamento, comporServidor } from '../_compartilhado/composicao.ts';
import { criarManipulador } from '../_compartilhado/manipulador.ts';
import { definirPublicarFechamento } from './publicarFechamento.ts';

Deno.serve(criarManipulador(definirPublicarFechamento(comporFechamento()), comporServidor()));
