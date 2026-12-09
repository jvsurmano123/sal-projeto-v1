import { comporDistribuidor } from '../_compartilhado/composicao.ts';
import { servirFuncaoSemUsuario } from '../_compartilhado/servirSemUsuario.ts';
import { definirDistribuirAvisos } from './distribuirAvisos.ts';

const servidor = comporDistribuidor();

servirFuncaoSemUsuario(definirDistribuirAvisos(servidor), servidor.chaveDeServico);
