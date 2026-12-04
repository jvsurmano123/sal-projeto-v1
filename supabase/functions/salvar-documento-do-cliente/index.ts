import { comporDocumentoDoCliente, comporServidor } from '../_compartilhado/composicao.ts';
import { criarManipulador } from '../_compartilhado/manipulador.ts';
import { definirSalvarDocumentoDoCliente } from './salvarDocumentoDoCliente.ts';

Deno.serve(criarManipulador(definirSalvarDocumentoDoCliente(comporDocumentoDoCliente()), comporServidor()));
