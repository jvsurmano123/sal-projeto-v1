import type { PacoteDoCampo, SituacaoDoEvento } from '@central/dominio';

export function comDecisao(
  pacote: PacoteDoCampo,
  eventoId: string,
  decisao: { readonly situacao: SituacaoDoEvento; readonly motivo: string | null },
): PacoteDoCampo {
  return {
    ...pacote,
    eventos: pacote.eventos.map((evento) => (evento.id === eventoId ? { ...evento, ...decisao } : evento)),
  };
}
