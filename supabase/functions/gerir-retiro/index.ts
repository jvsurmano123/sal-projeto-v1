import { comporRetiros } from '../_compartilhado/adaptadores/retirosDoServidor.ts';
import { criarClienteDoServidor } from '../_compartilhado/adaptadores/clienteDoServidor.ts';
import { criarLeitorDoUsuarioSupabase } from '../_compartilhado/adaptadores/leitorDoUsuarioSupabase.ts';
import { lerAmbienteDoServidor } from '../_compartilhado/adaptadores/ambiente.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirGerirRetiro } from './gerirRetiro.ts';

const ambiente = lerAmbienteDoServidor();
servirFuncao(
  definirGerirRetiro(comporRetiros(ambiente), criarLeitorDoUsuarioSupabase(criarClienteDoServidor(ambiente))),
);
