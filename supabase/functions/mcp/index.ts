import { comporAgente, comporLeiturasDoAgente } from '../_compartilhado/composicao.ts';
import { montarCatalogo } from './catalogo.ts';
import { criarManipuladorDoMcp } from './protocolo.ts';

Deno.serve(criarManipuladorDoMcp(comporAgente(), montarCatalogo({ leituras: comporLeiturasDoAgente() })));
