import { servirFuncao } from '../_compartilhado/servir.ts';
import { comporDietaPlanejada } from '../_compartilhado/composicao.ts';
import { definirGuardarDietaPlanejada } from './guardarDietaPlanejada.ts';

servirFuncao(definirGuardarDietaPlanejada(comporDietaPlanejada()));
