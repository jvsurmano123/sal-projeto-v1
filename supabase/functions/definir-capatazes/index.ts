import { comporEstrutura } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirDefinirCapatazes } from './definirCapatazes.ts';

const { capatazes, lerUsuarioParaAutorizar } = comporEstrutura();

servirFuncao(definirDefinirCapatazes(capatazes, lerUsuarioParaAutorizar));
