import { comporGeometriaDoPasto } from '../_compartilhado/adaptadores/geometriaDoPastoDoServidor.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGuardarGeometriaDoPasto } from './guardarGeometriaDoPasto.ts';

servirFuncao(definirGuardarGeometriaDoPasto(comporGeometriaDoPasto()));
