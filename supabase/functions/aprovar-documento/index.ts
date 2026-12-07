import { comporAprovacaoDoDocumento, comporServidor } from '../_compartilhado/composicao.ts';
import { criarManipulador } from '../_compartilhado/manipulador.ts';
import { definirAprovarDocumento } from './aprovarDocumento.ts';

Deno.serve(criarManipulador(definirAprovarDocumento(comporAprovacaoDoDocumento()), comporServidor()));
