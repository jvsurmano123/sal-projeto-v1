import { comporConsultor } from '../_compartilhado/composicaoDoConsultor.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirRegistrarDespesa } from './registrarDespesa.ts';

servirFuncao(definirRegistrarDespesa(comporConsultor()));
