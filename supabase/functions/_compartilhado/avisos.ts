import {
  criarDistribuirAvisos,
  criarEnviarEmail,
  criarResumirAvisos,
  type RepositorioDosAvisos,
} from '@central/aplicacao';
import { lerAmbienteDoServidor, type AmbienteDoServidor } from './adaptadores/ambiente.ts';
import { criarClienteDoServidor } from './adaptadores/clienteDoServidor.ts';
import { criarEnviadorDeEmailBrevo } from './adaptadores/enviadorDeEmailBrevo.ts';
import { criarMedidorDeUsoSupabase } from './adaptadores/medidorDeUsoSupabase.ts';
import { criarRepositorioDosAvisosSupabase } from './adaptadores/repositorioDosAvisosSupabase.ts';

export type ServidorDosAvisos = {
  readonly chaveDeServico: string;
  readonly distribuir: ReturnType<typeof criarDistribuirAvisos>;
  readonly resumir: ReturnType<typeof criarResumirAvisos>;
};

export type DependenciasDoDistribuidorDoSservidor = {
  readonly avisos: RepositorioDosAvisos;
  readonly enviarEmail: ReturnType<typeof criarEnviarEmail>;
};

export function ligarDistribuidor(
  chaveDeServico: string,
  dependencias: DependenciasDoDistribuidorDoSservidor,
): ServidorDosAvisos {
  return {
    chaveDeServico,
    distribuir: criarDistribuirAvisos(dependencias),
    resumir: criarResumirAvisos(dependencias),
  };
}

export function comporDistribuidor(ambiente: AmbienteDoServidor = lerAmbienteDoServidor()): ServidorDosAvisos {
  const cliente = criarClienteDoServidor(ambiente);
  return ligarDistribuidor(ambiente.chaveDeServico, {
    avisos: criarRepositorioDosAvisosSupabase(cliente),
    enviarEmail: criarEnviarEmail({
      medidor: criarMedidorDeUsoSupabase(cliente),
      enviador: criarEnviadorDeEmailBrevo(),
    }),
  });
}
