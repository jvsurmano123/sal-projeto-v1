import { comporConsultor } from '../_compartilhado/composicaoDoConsultor.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirImplantarFazenda } from './implantarFazenda.ts';

servirFuncao(definirImplantarFazenda(comporConsultor()));
