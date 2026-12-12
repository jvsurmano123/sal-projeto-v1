const ORIGEM_DA_RESPOSTA_DO_SUPORTE = 'resposta_do_suporte';

export function chamadoDoAviso(linha: { readonly origem?: string; readonly origem_id?: string }): {
  readonly chamadoId?: string;
} {
  return linha.origem === ORIGEM_DA_RESPOSTA_DO_SUPORTE && linha.origem_id !== undefined
    ? { chamadoId: linha.origem_id }
    : {};
}
