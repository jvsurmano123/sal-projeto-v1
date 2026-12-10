import { comporPastagemExtra } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGuardarVedacaoPlanejada } from './guardarVedacaoPlanejada.ts';

servirFuncao(definirGuardarVedacaoPlanejada(comporPastagemExtra()));
