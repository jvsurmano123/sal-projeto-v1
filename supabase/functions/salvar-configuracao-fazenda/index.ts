import { comporConfiguracaoDaFazenda } from '../_compartilhado/adaptadores/configuracaoDaFazendaSupabase.ts';
import { servirFuncao } from '../_compartilhado/servir.ts';
import { definirSalvarConfiguracaoFazenda } from './salvarConfiguracaoFazenda.ts';

servirFuncao(definirSalvarConfiguracaoFazenda(comporConfiguracaoDaFazenda()));
