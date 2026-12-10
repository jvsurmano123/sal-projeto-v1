import { comporMotorDeDerivados } from '../_compartilhado/composicao.ts';
import { servirFuncaoSemUsuario } from '../_compartilhado/servirSemUsuario.ts';
import { definirRecalcularDerivados } from './recalcularDerivados.ts';

const servidor = comporMotorDeDerivados();

servirFuncaoSemUsuario(definirRecalcularDerivados(servidor), servidor.chaveDeServico);
