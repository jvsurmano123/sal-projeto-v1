export const PARAMETRO_DO_CHAMADO = 'chamado';

export function buscaDoChamado(chamadoId: string): string {
  return `?${new URLSearchParams({ [PARAMETRO_DO_CHAMADO]: chamadoId }).toString()}`;
}
