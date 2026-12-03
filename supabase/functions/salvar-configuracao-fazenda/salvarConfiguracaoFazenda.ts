import { esquemaDoPedidoDaConfiguracaoDaFazenda } from '@central/contratos';
import type { ServidorDaConfiguracaoDaFazenda } from '../_compartilhado/configuracaoDaFazenda.ts';
import { definirFuncaoDaGestao } from '../_compartilhado/gestao.ts';

export function definirSalvarConfiguracaoFazenda(servidor: ServidorDaConfiguracaoDaFazenda) {
  return definirFuncaoDaGestao({
    nome: 'salvar-configuracao-fazenda',
    entrada: esquemaDoPedidoDaConfiguracaoDaFazenda,
    lerUsuarioParaAutorizar: servidor.lerUsuarioParaAutorizar,
    executar: servidor.executarConfiguracao,
  });
}
