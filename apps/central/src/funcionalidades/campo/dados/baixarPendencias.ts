import type { ItemDaFila } from '@central/aplicacao';

export type PendenciasParaBaixar = {
  readonly fazendaId: string;
  readonly fila: ReadonlyArray<ItemDaFila>;
  readonly agora: number;
};

export function baixarPendencias({ fazendaId, fila, agora }: PendenciasParaBaixar): void {
  const exportadoEm = new Date(agora).toISOString();
  const conteudo = JSON.stringify({ fazendaId, exportadoEm, fila }, null, 2);
  const endereco = URL.createObjectURL(new Blob([conteudo], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = endereco;
  link.download = `pendencias-${fazendaId}-${exportadoEm.slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(endereco);
}
