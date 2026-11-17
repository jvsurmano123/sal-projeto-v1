import { lerMeta, type Escopo, type MetaEscopo } from '@/lib/bancoLocal';

export interface StatusOffline {
  /** Pronto para o campo: service worker ativo E pacote de campo recebido neste aparelho. */
  ready: boolean;
  /** Conjuntos do pacote com pelo menos uma linha (antes: chaves do cache antigo). */
  cachedKeys: number;
  swActive: boolean;
  /** Linhas por conjunto no último pacote (vazio sem pacote). */
  contagens: MetaEscopo['contagens'];
  /** Quando o último pacote foi gravado (ms desde epoch), ou `null` sem pacote. */
  ultimoPacoteEm: number | null;
}

/**
 * O aparelho está pronto para trabalhar sem sinal?
 * Sem `escopo` (`<farmId>:<userId>`), nunca está pronto.
 */
export async function isOfflineReady(escopo?: Escopo | null): Promise<StatusOffline> {
  let swActive = false;
  try {
    if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
      const reg = await navigator.serviceWorker.getRegistration();
      swActive = !!(reg && reg.active);
    }
  } catch {
    swActive = false;
  }

  let meta: MetaEscopo | undefined;
  if (escopo) {
    try {
      meta = await lerMeta(escopo);
    } catch {
      meta = undefined;
    }
  }

  const contagens = meta?.contagens ?? {};
  const cachedKeys = Object.values(contagens).filter((n) => typeof n === 'number' && n > 0).length;

  return {
    ready: swActive && !!meta,
    cachedKeys,
    swActive,
    contagens,
    ultimoPacoteEm: meta?.ultimoPacoteEm ?? null,
  };
}
