import { comporEstrutura } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirDefinirCapatazes } from './definirCapatazes.ts';

const { capatazes } = comporEstrutura();

servirFuncao(definirDefinirCapatazes(capatazes, capatazes.lerPessoas));
