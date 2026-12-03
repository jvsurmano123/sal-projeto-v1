import { comporDocumentosDoNucleo } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirSalvarRascunho } from './salvarRascunho.ts';

servirFuncao(definirSalvarRascunho(comporDocumentosDoNucleo()));
