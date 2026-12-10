import { comporNotasDoPbc } from '../_compartilhado/adaptadores/pbcDoServidor.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirRegistrarNotaDoPbc } from './registrarNotaDoPbc.ts';

servirFuncao(definirRegistrarNotaDoPbc(comporNotasDoPbc()));
