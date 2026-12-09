import { comporPedidosLgpd } from '../_compartilhado/composicao.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirAtenderPedidoLgpd } from './atenderPedidoLgpd.ts';

servirFuncao(definirAtenderPedidoLgpd(comporPedidosLgpd()));
