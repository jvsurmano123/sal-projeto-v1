import { comporGestao } from '../_compartilhado/composicao.ts';
import { comporPessoasSemEmail } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirCriarPessoaSemEmail } from './criarPessoaSemEmail.ts';

servirFuncao(definirCriarPessoaSemEmail(comporPessoasSemEmail(), comporGestao().lerUsuarioParaAutorizar));
