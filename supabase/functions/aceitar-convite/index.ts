import { comporConvites } from '../_compartilhado/composicao.ts';
import { servirFuncaoPublica } from '../_compartilhado/servirPublica.ts';
import { definirAceitarConvite } from './aceitarConvite.ts';

servirFuncaoPublica(definirAceitarConvite(comporConvites()));
