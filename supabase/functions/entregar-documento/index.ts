import { comporEntregas } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirEntregarDocumento } from './entregarDocumento.ts';

servirFuncao(definirEntregarDocumento(comporEntregas()));
