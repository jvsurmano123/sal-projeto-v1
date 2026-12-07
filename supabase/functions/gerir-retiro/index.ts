import { comporGerirRetiro } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGerirRetiro } from './gerirRetiro.ts';

const { retiros, lerUsuarioParaAutorizar } = comporGerirRetiro();
servirFuncao(definirGerirRetiro(retiros, lerUsuarioParaAutorizar));
