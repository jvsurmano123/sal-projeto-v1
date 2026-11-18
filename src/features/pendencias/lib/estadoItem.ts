/**
 * Regras de apresentação de um item da outbox na tela de Pendências.
 * Funções puras (fáceis de testar).
 */
import type { ItemOutboxVisivel } from '@/lib/outbox';

export type TomEstado = 'neutro' | 'aviso' | 'problema';

export interface EstadoApresentado {
  /** "Aguardando envio", "Com problema"… */
  rotulo: string;
  /** Frase complementar (mensagem do erro, quando tenta de novo…). */
  detalhe?: string;
  tom: TomEstado;
}

/** "menos de 1 min", "5 min", "2 h", "1 dia". */
export function formatarEspera(ms: number): string {
  const minutos = Math.ceil(ms / 60_000);
  if (minutos <= 1) return 'menos de 1 min';
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `${horas} h`;
  const dias = Math.round(horas / 24);
  return dias === 1 ? '1 dia' : `${dias} dias`;
}

export function formatarDataHora(epochMs: number): string {
  return new Date(epochMs).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function estadoDoItem(
  item: ItemOutboxVisivel,
  agora: number,
  porId: ReadonlyMap<string, ItemOutboxVisivel>,
): EstadoApresentado {
  if (item.estado === 'falhou') {
    return {
      rotulo: 'Com problema',
      detalhe: item.erro?.mensagem ?? 'O servidor recusou este lançamento.',
      tom: 'problema',
    };
  }

  if (item.bloqueadoPor) {
    const bloqueador = porId.get(item.bloqueadoPor);
    return {
      rotulo: 'Bloqueado por outro lançamento',
      detalhe: bloqueador
        ? `Depende de "${bloqueador.rotulo}${bloqueador.descricao ? ` · ${bloqueador.descricao}` : ''}", que está com problema. Resolva aquele primeiro.`
        : 'Depende de um lançamento que está com problema. Resolva aquele primeiro.',
      tom: 'aviso',
    };
  }

  if (item.estado === 'enviando') {
    return { rotulo: 'Enviando…', tom: 'neutro' };
  }

  if (item.proximaTentativa > agora) {
    return {
      rotulo: `Tentando de novo em ${formatarEspera(item.proximaTentativa - agora)}`,
      detalhe: item.erro?.mensagem,
      tom: 'aviso',
    };
  }

  return { rotulo: 'Aguardando envio', tom: 'neutro' };
}

/**
 * Ids dos itens que dependem (direta ou indiretamente) de `id`, segundo a
 * lista atual. É o que `descartar` também vai remover.
 */
export function dependentesDe(id: string, itens: readonly ItemOutboxVisivel[]): string[] {
  const encontrados = new Set<string>();
  let fronteira = [id];
  while (fronteira.length > 0) {
    const proxima: string[] = [];
    for (const item of itens) {
      if (item.id === id || encontrados.has(item.id)) continue;
      if (item.dependeDe?.some((d) => fronteira.includes(d))) {
        encontrados.add(item.id);
        proxima.push(item.id);
      }
    }
    fronteira = proxima;
  }
  return [...encontrados];
}

/** Campos do payload que o formulário "Corrigir" consegue editar. */
export type ValorEditavel = string | number | boolean | null;

export function camposEditaveis(payload: unknown): Array<[string, ValorEditavel]> {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return [];
  return Object.entries(payload as Record<string, unknown>).filter(
    (par): par is [string, ValorEditavel] => {
      const v = par[1];
      return v === null || ['string', 'number', 'boolean'].includes(typeof v);
    },
  );
}

/**
 * Pode abrir "Corrigir"? Se o núcleo informar `editavel` no item, vale o que
 * ele disser; senão, depende de haver campos simples no payload (e o núcleo
 * ainda valida com `Executor.validarCorrecao` ao salvar).
 */
export function podeCorrigir(item: ItemOutboxVisivel): boolean {
  const editavel = (item as ItemOutboxVisivel & { editavel?: boolean }).editavel;
  if (editavel === false) return false;
  return camposEditaveis(item.payload).length > 0;
}

/** Conflito de quantidade: o lote mudou desde que o formulário foi aberto. */
export function ajusteEmConflito(
  item: Pick<ItemOutboxVisivel, 'erro' | 'payload'>,
): { novaQuantidade: number; payload: Record<string, unknown> } | null {
  if (item.erro?.codigo !== 'CONFLITO_QUANTIDADE') return null;
  const payload = item.payload as { ajuste_quantidade?: { nova_quantidade?: unknown } } | null;
  const nova = Number(payload?.ajuste_quantidade?.nova_quantidade);
  if (!payload?.ajuste_quantidade || !Number.isFinite(nova)) return null;
  return { novaQuantidade: nova, payload: payload as Record<string, unknown> };
}

/**
 * Mesmo ajuste, confirmado pelo usuário depois de ver a contagem atual: sem
 * `quantidade_base`, o executor não confere a base de novo (o saldo é absoluto).
 */
export function payloadAjusteConfirmado(payload: Record<string, unknown>): Record<string, unknown> {
  const { quantidade_base: _descartada, ...ajuste } = payload.ajuste_quantidade as Record<string, unknown>;
  return { ...payload, ajuste_quantidade: ajuste };
}
