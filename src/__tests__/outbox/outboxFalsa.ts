/**
 * Outbox falsa, em memória, para os testes dos FLUXOS (serviços e telas) do
 * rebanho. Use com:
 *
 *   vi.mock('@/lib/outbox', () => import('./outbox/outboxFalsa'));
 *
 * `enfileirar` guarda o item (id repetido devolve o existente, como o núcleo);
 * `enviarPeloExecutor` faz o que o núcleo faria: chama o executor real do tipo.
 */
import { vi } from 'vitest';
import { executoresRebanho } from '@/lib/outbox/executores/rebanho';
import type { ItemOutbox, ItemOutboxVisivel } from '@/lib/outbox/tipos';

export const EVENTO_DADOS_ENVIADOS = 'app:data-synced';
export const LIMITE_OUTBOX = 5000;

export const itensDaOutbox: ItemOutbox[] = [];
let seq = 0;

export const enfileirar = vi.fn(
  async (tipo: string, payload: unknown, opcoes: { id?: string; farmId?: string; usuarioId?: string; dependeDe?: string[] } = {}) => {
    const id = opcoes.id ?? `item-${seq + 1}`;
    const existente = itensDaOutbox.find((i) => i.id === id);
    if (existente) return existente;
    seq += 1;
    const item: ItemOutbox = {
      id,
      seq,
      tipo,
      payload,
      estado: 'pendente',
      tentativas: 0,
      proximaTentativa: 0,
      criadoEm: Date.now(),
      farmId: opcoes.farmId,
      usuarioId: opcoes.usuarioId,
      dependeDe: opcoes.dependeDe,
    };
    itensDaOutbox.push(item);
    return item;
  },
);

export const listarPendencias = vi.fn(async (): Promise<ItemOutboxVisivel[]> =>
  itensDaOutbox.map((i) => ({ ...i, rotulo: i.tipo, descricao: '', editavel: false })),
);

export const descartar = vi.fn(async (id: string) => {
  const idx = itensDaOutbox.findIndex((i) => i.id === id);
  if (idx >= 0) itensDaOutbox.splice(idx, 1);
  return { descartados: idx >= 0 ? [id] : [] };
});

/** Efeitos dos itens não enviados, como o núcleo: `falhou` fica de fora (salvo `incluirFalhos`). */
export const efeitosPendentes = vi.fn(async (opcoes?: { incluirFalhos?: boolean }) =>
  itensDaOutbox
    .filter((i) => opcoes?.incluirFalhos || i.estado !== 'falhou')
    .flatMap((i) => {
      const ex = executoresRebanho.find((e) => e.tipo === i.tipo);
      return (ex?.efeitos?.(i.payload) ?? []).map((e) => ({ ...e, itemId: i.id }));
    }),
);

export const assinarPendencias = vi.fn(() => () => {});
export const aplicarVisaoOtimista = vi.fn(async <L>(lotes: L[]) => lotes);
export const processarAgora = vi.fn(async () => {});

/** Zera a outbox falsa (chame no beforeEach). */
export function limparOutboxFalsa(): void {
  itensDaOutbox.length = 0;
  seq = 0;
}

/** Itens de um tipo, na ordem. */
export function itensDoTipo<P = Record<string, unknown>>(tipo: string): ItemOutbox<P>[] {
  return itensDaOutbox.filter((i) => i.tipo === tipo) as ItemOutbox<P>[];
}

/** Envia o item pelo executor real, como o núcleo faria. */
export async function enviarPeloExecutor(item: ItemOutbox): Promise<void> {
  const executor = executoresRebanho.find((e) => e.tipo === item.tipo);
  if (!executor) throw new Error(`sem executor para ${item.tipo}`);
  await executor.executar(item.payload, item, { tentativa: 1 });
}
