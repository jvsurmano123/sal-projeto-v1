/**
 * Limpeza dos dados locais do app (usada no logout).
 *
 * O app guarda dados da fazenda no aparelho para funcionar offline:
 * - IndexedDB (idb-keyval): caches de dados e filas de sincronização;
 * - localStorage: sessão, fila offline genérica e convite pendente;
 * - Cache Storage do service worker: respostas da API, páginas e imagens.
 *
 * Ao sair, tudo isso é apagado para que o próximo usuário do aparelho não veja
 * dados de outra pessoa ou fazenda. Ficam só:
 * - a preferência de tema (não é dado da fazenda);
 * - o pré-cache do service worker (`workbox-precache*`), que contém apenas o
 *   código do app. Sem ele, o app não abriria a tela de login offline.
 */
import { clear as limparIdbKeyval, keys as chavesIdb, get as lerIdb } from 'idb-keyval';
import { getQueueCount } from './offlineQueue';

/** Chaves do localStorage que sobrevivem ao logout. */
const CHAVES_LOCALSTORAGE_PRESERVADAS = new Set(['theme-preference']);

/**
 * Na troca de usuário (`preservarSessao`), a sessão nova do Supabase
 * (`sb-<projeto>-auth-token`) e o convite que a pessoa nova abriu também ficam.
 */
const PADRAO_SESSAO_SUPABASE = /^sb-.+-auth-token(-code-verifier)?$/;
const CHAVES_PRESERVADAS_NA_TROCA = new Set(['convite_pendente']);

export interface OpcoesLimpeza {
  /** Mantém a sessão atual do Supabase e o convite pendente (troca de usuário sem logout). */
  preservarSessao?: boolean;
}

/** Banco padrão do idb-keyval: é limpo com `clear()`, não apagado (a conexão fica aberta). */
const BANCO_IDB_KEYVAL = 'keyval-store';

/** Caches do service worker que só têm o código do app. */
const PREFIXO_PRECACHE = 'workbox-precache';

/**
 * Conta registros criados offline que ainda não chegaram ao servidor.
 *
 * Soma as filas do IndexedDB (toda chave terminada em `_queue`, como
 * `pending_distributions_queue`, `transfer_sync_queue`, `pending_batches_queue`
 * e as batidas em conflito), as listas de falhas do SyncEngine (`*_falhas`:
 * registros recusados que ainda podem ser reenviados) e a fila genérica do localStorage.
 */
export async function contarPendentesDeSync(): Promise<number> {
  let total = 0;

  try {
    const chaves = await chavesIdb();
    for (const chave of chaves) {
      if (typeof chave !== 'string' || !(chave.endsWith('_queue') || chave.endsWith('_falhas'))) continue;
      const valor = await lerIdb(chave);
      if (Array.isArray(valor)) total += valor.length;
    }
  } catch {
    // IndexedDB indisponível: considera só a fila do localStorage.
  }

  try {
    total += await getQueueCount();
  } catch {
    /* silencioso */
  }

  return total;
}

async function limparIndexedDb(): Promise<void> {
  await limparIdbKeyval();

  // Outros bancos (ex.: criados por versões antigas). Não espera bancos travados.
  const idb = typeof indexedDB !== 'undefined' ? indexedDB : undefined;
  if (!idb || typeof idb.databases !== 'function') return;

  const bancos = await idb.databases();
  await Promise.all(
    bancos
      .map((b) => b.name)
      .filter((nome): nome is string => !!nome && nome !== BANCO_IDB_KEYVAL)
      .map(
        (nome) =>
          new Promise<void>((resolve) => {
            const req = idb.deleteDatabase(nome);
            req.onsuccess = () => resolve();
            req.onerror = () => resolve();
            req.onblocked = () => resolve();
          }),
      ),
  );
}

function preservar(chave: string, opcoes: OpcoesLimpeza): boolean {
  if (CHAVES_LOCALSTORAGE_PRESERVADAS.has(chave)) return true;
  if (!opcoes.preservarSessao) return false;
  return PADRAO_SESSAO_SUPABASE.test(chave) || CHAVES_PRESERVADAS_NA_TROCA.has(chave);
}

function limparStorage(opcoes: OpcoesLimpeza): void {
  if (typeof localStorage !== 'undefined') {
    const remover: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const chave = localStorage.key(i);
      if (chave && !preservar(chave, opcoes)) remover.push(chave);
    }
    remover.forEach((chave) => localStorage.removeItem(chave));
  }

  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.clear();
  }
}

async function limparCachesDoServiceWorker(): Promise<void> {
  if (typeof caches === 'undefined') return;
  const nomes = await caches.keys();
  await Promise.all(
    nomes
      .filter((nome) => !nome.startsWith(PREFIXO_PRECACHE))
      .map((nome) => caches.delete(nome)),
  );
}

/**
 * Apaga os dados locais do app: IndexedDB, filas offline, localStorage e
 * caches de dados do service worker.
 *
 * Cada etapa roda isolada: a falha de uma não impede as outras.
 */
export async function limparDadosLocais(opcoes: OpcoesLimpeza = {}): Promise<void> {
  const resultados = await Promise.allSettled([
    limparIndexedDb(),
    Promise.resolve().then(() => limparStorage(opcoes)),
    limparCachesDoServiceWorker(),
  ]);

  resultados.forEach((r) => {
    if (r.status === 'rejected') {
      console.warn('[limparDadosLocais] Falha ao limpar parte dos dados locais:', r.reason);
    }
  });
}
