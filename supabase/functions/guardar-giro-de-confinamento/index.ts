import { servirFuncao } from '../_compartilhado/servir.ts';
import { comporGiroDeConfinamento } from '../_compartilhado/composicao.ts';
import { definirGuardarGiroDeConfinamento } from './guardarGiroDeConfinamento.ts';

servirFuncao(definirGuardarGiroDeConfinamento(comporGiroDeConfinamento()));
