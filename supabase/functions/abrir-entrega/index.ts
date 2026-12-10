import { comporAbrirEntrega } from '../_compartilhado/adaptadores/linksDaEntregaSupabase.ts';
import { comporServidorPublico } from '../_compartilhado/composicao.ts';
import { criarManipuladorDoLink } from './abrirEntrega.ts';

Deno.serve(criarManipuladorDoLink(comporAbrirEntrega(), comporServidorPublico()));
