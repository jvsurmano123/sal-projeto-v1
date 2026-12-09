import { comporPessoasSemEmail } from '../_compartilhado/composicao.ts';
import { servirFuncaoPublica } from '../_compartilhado/servirPublica.ts';
import { definirPrimeiroAcesso } from './primeiroAcesso.ts';

servirFuncaoPublica(definirPrimeiroAcesso(comporPessoasSemEmail()));
