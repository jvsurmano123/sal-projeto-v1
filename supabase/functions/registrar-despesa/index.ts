import { comporConsultor } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirRegistrarDespesa } from './registrarDespesa.ts';

servirFuncao(definirRegistrarDespesa(comporConsultor()));
