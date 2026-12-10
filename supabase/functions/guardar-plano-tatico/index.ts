import { comporServidor } from '../_compartilhado/composicao.ts';
import { comporPlanoTatico } from '../_compartilhado/adaptadores/composicaoDosDocumentos.ts';
import { criarManipulador } from '../_compartilhado/manipulador.ts';
import { definirGuardarPlanoTatico } from './guardarPlanoTatico.ts';

Deno.serve(criarManipulador(definirGuardarPlanoTatico(comporPlanoTatico()), comporServidor()));
