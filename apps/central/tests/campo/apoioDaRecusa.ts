import type { Page } from '@playwright/test';
import { consultar, FAZENDA_ID } from './apoio';
import type { DadosDaCompra } from './tiposDoSemeador';

export function rejeitarNoBanco(eventoId: string, emailDeQuemDecide: string, motivo: string): void {
  const decisor = `(SELECT id FROM central.usuario WHERE email = '${emailDeQuemDecide}')`;
  consultar(
    `SELECT central.decidir_lancamento_do_campo('${eventoId}', '${FAZENDA_ID}', ${decisor}, 'rejeitado', '${motivo}', ARRAY[]::text[], '{}'::jsonb, 0, now())`,
  );
}

export function reenvioNoBanco(eventoId: string): { readonly id: string; readonly situacao: string } | null {
  const linha = consultar(
    `SELECT id, situacao FROM central.evento WHERE fazenda_id = '${FAZENDA_ID}' AND corrige_evento_id = '${eventoId}' AND tipo <> 'correcao'`,
  );
  const [id, situacao] = linha.split('|');
  return id === undefined || id === '' || situacao === undefined ? null : { id, situacao };
}

export async function lerDadosDaCompra(page: Page): Promise<DadosDaCompra> {
  const compra = await page.evaluate(
    (fazendaId: string) => window.lerDadosDaCompra?.(fazendaId) ?? Promise.resolve(null),
    FAZENDA_ID,
  );
  if (compra === null) throw new Error('não achei um lote ativo para montar a compra');
  return compra;
}
