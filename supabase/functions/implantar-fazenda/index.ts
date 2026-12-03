import { comporConsultor } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirImplantarFazenda } from './implantarFazenda.ts';

servirFuncao(definirImplantarFazenda(comporConsultor()));
