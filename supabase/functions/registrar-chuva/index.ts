import { comporPastagemExtra } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirRegistrarChuva } from './registrarChuva.ts';

servirFuncao(definirRegistrarChuva(comporPastagemExtra()));
