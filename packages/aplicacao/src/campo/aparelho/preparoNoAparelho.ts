import type { PacoteDoCampo, UsuarioParaAutorizar } from '@central/dominio';
import type { CofreDoCampo, PacoteNoAparelho, ServidorDoCampo } from './portas.ts';

export async function lerPreparoSeDer(
  servidor: ServidorDoCampo,
  fazendaId: string,
  usuario: UsuarioParaAutorizar | undefined,
): Promise<unknown> {
  try {
    return (await servidor.lerPreparo?.(fazendaId, usuario)) ?? null;
  } catch {
    return null;
  }
}

export async function comPreparo(
  cofre: CofreDoCampo,
  pacote: PacoteDoCampo,
  baixado: unknown,
): Promise<PacoteNoAparelho> {
  if (pacote.consultor === undefined) return pacote;
  const preparo = baixado ?? (await cofre.lerPacote(pacote.fazendaId))?.preparo;
  return preparo === undefined ? pacote : { ...pacote, preparo };
}
