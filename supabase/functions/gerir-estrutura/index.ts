import { comporEstrutura } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGerirEstrutura } from './gerirEstrutura.ts';

const { estrutura, lerUsuarioParaAutorizar } = comporEstrutura();

servirFuncao(definirGerirEstrutura(estrutura, lerUsuarioParaAutorizar));
