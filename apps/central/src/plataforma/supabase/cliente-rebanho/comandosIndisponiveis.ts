import { falha } from '@central/dominio';
import { criarComandosDaPaginaDoCliente } from './comandos.ts';

export function comandosDoClienteDisponiveis(
  comandos: ReturnType<typeof criarComandosDaPaginaDoCliente> | undefined,
): ReturnType<typeof criarComandosDaPaginaDoCliente> {
  if (comandos !== undefined) return comandos;
  const indisponivel = () => Promise.resolve(falha({ codigo: 'sem_conexao' }));
  return {
    salvarProjecaoRebanho: indisponivel,
    publicarProjecaoRebanho: indisponivel,
    salvarDietaPlanejada: indisponivel,
    salvarGiroDeConfinamento: indisponivel,
    cadastrarInsumoDoCatalogo: indisponivel,
    informarPrecoDaEntrada: indisponivel,
  };
}
