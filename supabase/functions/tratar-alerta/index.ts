import { comporGestao } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirTratarAlerta } from './tratarAlerta.ts';

servirFuncao(definirTratarAlerta(comporGestao()));
