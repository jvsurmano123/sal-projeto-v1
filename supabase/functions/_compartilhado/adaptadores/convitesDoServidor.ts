import { lerAmbienteDoRastreio, lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDeLogin, criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarRastreioDoSentry } from './rastreioDoSentry.ts';
import {
  cofreDeTokensDoServidor,
  criarContasDeAcessoSupabase,
  criarRepositorioDeConvitesSupabase,
} from './convitesSupabase.ts';
import { criarEnviadorDeEmailBrevo } from './enviadorDeEmailBrevo.ts';
import { criarEnvioDoConvite, lerUrlDaCentral } from './envioDoConvite.ts';
import { escreverLogNoConsole } from './escritorDeLogNoConsole.ts';
import { novoIdDeRequisicao } from './ids.ts';
import { criarLeitorDoUsuarioSupabase } from './leitorDoUsuarioSupabase.ts';
import { agoraEmMsDoServidor, relogioDoServidor } from './relogio.ts';
import { ligarConvites, type ServidorDeConvites } from '../convites.ts';
import type { DependenciasDaFuncaoPublica } from '../manipuladorPublico.ts';

export function comporServidorPublico(): DependenciasDaFuncaoPublica {
  return {
    escreverLog: escreverLogNoConsole,
    rastrearErro: criarRastreioDoSentry(lerAmbienteDoRastreio()),
    agoraEmMs: agoraEmMsDoServidor,
    novoIdDeRequisicao,
  };
}

export function comporConvites(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDeConvites {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarConvites({
    lerUsuarioParaAutorizar: criarLeitorDoUsuarioSupabase(cliente),
    convites: criarRepositorioDeConvitesSupabase(cliente),
    cofre: cofreDeTokensDoServidor,
    contas: criarContasDeAcessoSupabase(cliente, () => criarClienteDeLogin(ambiente)),
    relogio: relogioDoServidor,
    envio: criarEnvioDoConvite(lerUrlDaCentral(), criarEnviadorDeEmailBrevo()),
  });
}
