/**
 * Limpeza dos dados locais do app (usada no logout).
 *
 * O app guarda dados da fazenda no aparelho para funcionar offline:
 * - IndexedDB: caches de dados (idb-keyval) e a outbox de lançamentos não enviados;
 * - localStorage: sessão, convite pendente e restos de versões antigas;
 * - Cache Storage do service worker: respostas da API, páginas e imagens.
 *
 * Ao sair, tudo isso é apagado para que o próximo usuário do aparelho não veja
 * dados de outra pessoa ou fazenda. Ficam só:
 * - a preferência de tema (não é dado da fazenda);
 * - o pré-cache do service worker (`workbox-precache*`), que contém apenas o
 *   código do app. Sem ele, o app não abriria a tela de login offline.
 */
import { clear as limparIdbKeyval } from 'idb-keyval';
import { contarPendencias } from '@/lib/outbox';
import { bancoLocal, NOME_BANCO_LOCAL } from '@/lib/bancoLocal';
import { NOME_BANCO_OUTBOX } from '@/lib/outbox/armazemDexie';

/** Chaves do localStorage que sobrevivem ao logout. */
const CHAVES_LOCALSTORAGE_PRESERVADAS = new Set(['theme-preference']);

/** Banco padrão do idb-keyval: é limpo com `clear()`, não apagado (a conexão fica aberta). */
const BANCO_IDB_KEYVAL = 'keyval-store';

/** Caches do service worker que só têm o código do app. */
const PREFIXO_PRECACHE = 'workbox-precache';

/**
 * Conta os lançamentos feitos no aparelho que ainda não chegaram ao servidor
 * (aguardando envio + com problema), lidos da outbox única.
 *
 * Devolve `null` quando não foi possível conferir (ex.: IndexedDB
 * indisponível): quem chama deve tratar como "pode haver pendências".
 */
export async function contarPendentesDeSync(): Promise<number | null> {
  try {
    const resumo = await contarPendencias();
    return resumo.total;
  } catch (erro) {
    console.warn('[limparDadosLocais] Não foi possível contar as pendências da outbox:', erro);
    return null;
  }
}

/** Quanto esperar um `deleteDatabase` bloqueado por outra conexão antes de desistir. */
const ESPERA_MAXIMA_PADRAO_MS = 4_000;

/** Bancos conhecidos do app (não dependem de `indexedDB.databases()`, que nem todo navegador tem). */
const BANCOS_CONHECIDOS = [NOME_BANCO_LOCAL, NOME_BANCO_OUTBOX];

export interface OpcoesLimpeza {
  /** Quanto esperar um banco preso por outra aba antes de desistir (ms). */
  esperaMaximaMs?: number;
}

export interface ResultadoLimpeza {
  /** `true` só se NENHUM dado ficou para trás (tabelas vazias ou banco apagado, em todos os bancos). */
  ok: boolean;
  /** Bancos que podem ainda ter dados (não deu para limpar nem apagar). */
  falhas: string[];
  /** Bancos cujo `deleteDatabase` ficou bloqueado por outra conexão (podem estar vazios mesmo assim). */
  bloqueados: string[];
}

/** Apaga o banco e espera de verdade: `blocked` NÃO é sucesso (só vale o `success`, ou desiste no prazo). */
function apagarBanco(idb: IDBFactory, nome: string, esperaMs: number): Promise<'apagado' | 'bloqueado' | 'erro'> {
  return new Promise((resolve) => {
    let bloqueado = false;
    let req: IDBOpenDBRequest;
    const timer = setTimeout(() => resolve(bloqueado ? 'bloqueado' : 'erro'), esperaMs);
    const terminar = (r: 'apagado' | 'bloqueado' | 'erro') => {
      clearTimeout(timer);
      resolve(r);
    };
    try {
      req = idb.deleteDatabase(nome);
    } catch {
      terminar('erro');
      return;
    }
    req.onsuccess = () => terminar('apagado');
    req.onerror = () => terminar('erro');
    req.onblocked = () => {
      bloqueado = true; // fica esperando o `success` até o prazo
    };
  });
}

/** Esvazia as tabelas do Dexie do app: funciona mesmo com o banco aberto (outbox + dados de campo). */
async function esvaziarBancoLocal(): Promise<void> {
  const db = bancoLocal();
  await db.transaction('rw', db.tables, async () => {
    for (const tabela of db.tables) await tabela.clear();
  });
}

async function limparIndexedDb(opcoes: OpcoesLimpeza): Promise<ResultadoLimpeza> {
  const esperaMs = opcoes.esperaMaximaMs ?? ESPERA_MAXIMA_PADRAO_MS;
  const resultado: ResultadoLimpeza = { ok: true, falhas: [], bloqueados: [] };

  await limparIdbKeyval();

  // 1. Esvazia o `sal-campo` por tabela (garantido mesmo com o banco aberto/bloqueado).
  let tabelasVazias = false;
  try {
    await esvaziarBancoLocal();
    tabelasVazias = true;
  } catch (erro) {
    console.warn('[limparDadosLocais] Não foi possível esvaziar as tabelas do sal-campo:', erro);
  }

  // 2. Fecha a conexão do app (sem desligar a reabertura: o app segue utilizável).
  try {
    bancoLocal().close({ disableAutoOpen: false });
  } catch (erro) {
    console.warn('[limparDadosLocais] Não foi possível fechar o sal-campo:', erro);
  }

  // 3. Apaga cada banco: lista explícita + (se existir) `databases()` para nomes legados.
  const idb = typeof indexedDB !== 'undefined' ? indexedDB : undefined;
  if (!idb) return resultado;

  const nomes = new Set<string>(BANCOS_CONHECIDOS);
  if (typeof idb.databases === 'function') {
    try {
      for (const b of await idb.databases()) {
        if (b.name && b.name !== BANCO_IDB_KEYVAL) nomes.add(b.name);
      }
    } catch {
      /* segue só com a lista conhecida */
    }
  }

  await Promise.all(
    [...nomes].map(async (nome) => {
      const r = await apagarBanco(idb, nome, esperaMs);
      if (r === 'apagado') return;
      if (r === 'bloqueado') resultado.bloqueados.push(nome);
      // O `sal-campo` já foi esvaziado por tabela: mesmo preso, não sobram dados.
      const limpoPorTabela = nome === NOME_BANCO_LOCAL && tabelasVazias;
      if (!limpoPorTabela) resultado.falhas.push(nome);
    }),
  );
  resultado.ok = resultado.falhas.length === 0;
  return resultado;
}

function limparStorage(): void {
  if (typeof localStorage !== 'undefined') {
    const remover: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const chave = localStorage.key(i);
      if (chave && !CHAVES_LOCALSTORAGE_PRESERVADAS.has(chave)) remover.push(chave);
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
 * Apaga os dados locais do app: IndexedDB (inclusive o `sal-campo` e a outbox),
 * filas offline, localStorage e caches de dados do service worker.
 *
 * Cada etapa roda isolada: a falha de uma não impede as outras. Devolve se o
 * IndexedDB ficou limpo; quem chama (o "Sair") não pode dizer "dados apagados"
 * quando `ok` for `false` (ex.: outra aba segurando o banco e tabelas que não
 * esvaziaram): deve pedir para fechar as outras abas e tentar de novo.
 */
export async function limparDadosLocais(opcoes: OpcoesLimpeza = {}): Promise<ResultadoLimpeza> {
  const [idb, ...resto] = await Promise.allSettled([
    limparIndexedDb(opcoes),
    Promise.resolve().then(limparStorage),
    limparCachesDoServiceWorker(),
  ]);

  resto.forEach((r) => {
    if (r.status === 'rejected') {
      console.warn('[limparDadosLocais] Falha ao limpar parte dos dados locais:', r.reason);
    }
  });

  if (idb.status === 'fulfilled') return idb.value;
  console.warn('[limparDadosLocais] Falha ao limpar o IndexedDB:', idb.reason);
  return { ok: false, falhas: [NOME_BANCO_LOCAL], bloqueados: [] };
}
