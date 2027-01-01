import type { PacoteDoCampo, Resultado } from '@central/dominio';
import type { ErroDeRegistrarLancamento, RepositorioDosLancamentos } from './portas.ts';

export type Pacotes = Map<string, PacoteDoCampo | null>;

type PedidoDePacote = {
  readonly dependencias: { readonly lancamentos: Pick<RepositorioDosLancamentos, 'lerPacote'> };
  readonly pacotes: Pacotes;
  readonly fazendaId: string;
  readonly origem: 'memoria' | 'servidor';
};

export async function lerPacote({
  dependencias,
  pacotes,
  fazendaId,
  origem,
}: PedidoDePacote): Promise<Resultado<PacoteDoCampo | null, ErroDeRegistrarLancamento>> {
  const guardado = origem === 'servidor' ? undefined : pacotes.get(fazendaId);
  if (guardado !== undefined) return { ok: true, valor: guardado };
  const lido = await dependencias.lancamentos.lerPacote(fazendaId);
  if (lido.ok) pacotes.set(fazendaId, lido.valor);
  return lido;
}
