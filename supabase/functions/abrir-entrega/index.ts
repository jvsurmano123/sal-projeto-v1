import { comporAbrirEntrega, comporServidorPublico } from '../_compartilhado/composicao.ts';
import { criarManipuladorDoLink } from './abrirEntrega.ts';

Deno.serve(criarManipuladorDoLink(comporAbrirEntrega(), comporServidorPublico()));
