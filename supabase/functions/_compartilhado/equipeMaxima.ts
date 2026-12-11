import { criarGerirEquipeMaxima, type DependenciasDaEquipeMaxima } from '@central/aplicacao';

export function ligarEquipeMaxima(dependencias: DependenciasDaEquipeMaxima) {
  return { gerir: criarGerirEquipeMaxima(dependencias) };
}

export type ServidorDaEquipeMaxima = ReturnType<typeof ligarEquipeMaxima>;
