import {
  criarDistribuirAvisos,
  criarEnviarEmail,
  criarEnviarPush,
  criarResumirAvisos,
  type RepositorioDosAvisos,
} from '@central/aplicacao';

export type ServidorDosAvisos = {
  readonly chaveDeServico: string;
  readonly distribuir: ReturnType<typeof criarDistribuirAvisos>;
  readonly resumir: ReturnType<typeof criarResumirAvisos>;
};

export type DependenciasDoDistribuidorDoServidor = {
  readonly avisos: RepositorioDosAvisos;
  readonly enviarEmail: ReturnType<typeof criarEnviarEmail>;
  readonly enviarPush: ReturnType<typeof criarEnviarPush>;
};

export function ligarDistribuidor(
  chaveDeServico: string,
  dependencias: DependenciasDoDistribuidorDoServidor,
): ServidorDosAvisos {
  return {
    chaveDeServico,
    distribuir: criarDistribuirAvisos(dependencias),
    resumir: criarResumirAvisos(dependencias),
  };
}
