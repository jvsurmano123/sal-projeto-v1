import { comporGestao } from '../_compartilhado/composicao.ts';
import { comporPessoasSemEmail } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGerarNovaSenhaProvisoria } from './gerarNovaSenhaProvisoria.ts';

servirFuncao(definirGerarNovaSenhaProvisoria(comporPessoasSemEmail(), comporGestao().lerUsuarioParaAutorizar));
