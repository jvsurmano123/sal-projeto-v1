import type { CanalDoRelatorioDaVisita, LeitorDoRelatorioDaVisita } from '@central/aplicacao';

export type PortasDoRelatorio = CanalDoRelatorioDaVisita & Pick<LeitorDoRelatorioDaVisita, 'abrirFotosDaVisita'>;

export function portasDoRelatorio({
  enviarRelatorioDaVisita,
  verPreviaDoRelatorio,
  entregarRelatorioDaVisita,
  guardarFotoDoRelatorio,
  abrirFotosDaVisita,
}: Partial<PortasDoRelatorio>): PortasDoRelatorio | null {
  if (enviarRelatorioDaVisita === undefined || verPreviaDoRelatorio === undefined) return null;
  if (entregarRelatorioDaVisita === undefined || guardarFotoDoRelatorio === undefined) return null;
  if (abrirFotosDaVisita === undefined) return null;
  return {
    enviarRelatorioDaVisita,
    verPreviaDoRelatorio,
    entregarRelatorioDaVisita,
    guardarFotoDoRelatorio,
    abrirFotosDaVisita,
  };
}
