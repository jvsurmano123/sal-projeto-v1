import type { RepositorioDaGestao } from '@central/aplicacao';
import { esquemaDaLinhaDaConfiguracaoDaFazenda } from '@central/contratos';
import type { ConfiguracaoDaFazenda } from '@central/dominio';
import { ligarConfiguracaoDaFazenda, type ServidorDaConfiguracaoDaFazenda } from '../configuracaoDaFazenda.ts';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor, type ClienteDoServidor } from './clienteDoServidor.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import { relogioDoServidor } from './relogio.ts';
import { argumentos, converter, criarConsultaDaChave, resultadoDaGravacao } from './repositoriosDaGestaoSupabase.ts';

export function criarRepositorioDaConfiguracaoDaFazendaSupabase(
  cliente: ClienteDoServidor,
): RepositorioDaGestao<ConfiguracaoDaFazenda> {
  return {
    ler: async (id) => {
      const lida = await cliente.from('configuracao_da_fazenda').select().eq('id', id).maybeSingle();
      return converter(lida, (linha) => esquemaDaLinhaDaConfiguracaoDaFazenda.parse(linha));
    },
    jaGravou: criarConsultaDaChave(cliente),
    guardar: async (gravacao) =>
      resultadoDaGravacao(await cliente.rpc('guardar_configuracao_da_fazenda', argumentos(gravacao))),
  };
}

export function comporConfiguracaoDaFazenda(
  ambiente: AmbienteDoServidor = lerAmbienteDoServidor(),
): ServidorDaConfiguracaoDaFazenda {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarConfiguracaoDaFazenda({
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    relogio: relogioDoServidor,
    configuracoes: criarRepositorioDaConfiguracaoDaFazendaSupabase(cliente),
  });
}
