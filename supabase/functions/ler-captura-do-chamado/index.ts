import { comporChamados } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirLerCapturaDoChamado } from './lerCapturaDoChamado.ts';

servirFuncao(definirLerCapturaDoChamado(comporChamados()));
