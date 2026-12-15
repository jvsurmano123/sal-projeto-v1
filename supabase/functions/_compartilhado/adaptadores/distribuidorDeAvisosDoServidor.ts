import { criarEnviarEmail, criarEnviarPush } from '@central/aplicacao';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './ambiente.ts';
import { criarClienteDoServidor } from './clienteDoServidor.ts';
import { criarEnviadorDeEmailBrevo } from './enviadorDeEmailBrevo.ts';
import { criarEnviadorDePushWeb } from './enviadorDePushWeb.ts';
import { criarInscricoesDePushSupabase } from './inscricoesDePushSupabase.ts';
import { criarMedidorDeUsoSupabase } from './medidorDeUsoSupabase.ts';
import { criarRepositorioDosAvisosSupabase } from './repositorioDosAvisosSupabase.ts';
import { ligarDistribuidor, type ServidorDosAvisos } from '../avisos.ts';

export function comporDistribuidor(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDosAvisos {
  const cliente = criarClienteDoServidor(ambiente);
  const medidor = criarMedidorDeUsoSupabase(cliente);
  return ligarDistribuidor(ambiente.chaveDeServico, {
    avisos: criarRepositorioDosAvisosSupabase(cliente),
    enviarEmail: criarEnviarEmail({ medidor, enviador: criarEnviadorDeEmailBrevo() }),
    enviarPush: criarEnviarPush({
      medidor,
      enviador: criarEnviadorDePushWeb(),
      inscricoes: criarInscricoesDePushSupabase(cliente),
    }),
  });
}
