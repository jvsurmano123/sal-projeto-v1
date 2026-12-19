import { comporAgente, comporLeiturasDoAgente } from '../_compartilhado/composicao.ts';
import { montarCatalogo } from './catalogo.ts';
import { FUNCOES_DO_MCP } from './funcoesDoMcp.ts';
import { criarManipuladorDoMcp } from './protocolo.ts';

const catalogo = montarCatalogo({ leituras: comporLeiturasDoAgente(), funcoes: FUNCOES_DO_MCP });

Deno.serve(criarManipuladorDoMcp(comporAgente(), catalogo));
