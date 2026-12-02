import { comporCadastroDoNucleo } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirRegistrarVedacao } from './registrarVedacao.ts';

servirFuncao(definirRegistrarVedacao(comporCadastroDoNucleo()));
