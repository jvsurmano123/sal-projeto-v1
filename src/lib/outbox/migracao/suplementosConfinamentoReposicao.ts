/**
 * Migração das filas antigas de suplementos, batidas, confinamento e reposição
 * para a outbox única.
 *
 * Fontes:
 * - IDB `pending_batches_queue` (batchSync) → `batida` pendente; o id antigo já
 *   era a `idempotency_key` de `criar_batida`, então é preservado.
 * - IDB `batch_conflicts_queue` (batchSync) → `batida` em `falhou` com o motivo.
 * - IDB `pending_confinements_queue` e `pending_replacements_queue` (SyncEngine):
 *   fila → pendente; `<chave>_falhas` → `falhou`; `<chave>_backup` (retrato
 *   tirado antes de um envio interrompido) → pendente, só para itens que não
 *   estão na fila nem nas falhas e se o retrato tiver menos de 1 h (mesma regra
 *   do `recoverFromBackup` antigo); `<chave>_schedule` só é apagado.
 * - localStorage `hermes_offline_queue` (fila genérica): SÓ as entidades
 *   `supplement`, `confinement` e `replacement`. As demais (lote, nascimento…)
 *   são de outro migrador e continuam na chave.
 *
 * Nenhum migrador apaga nada em `ler()`; o núcleo chama `limpar()` depois de
 * gravar tudo na outbox.
 */
import { get, del } from 'idb-keyval';
import type { ItemMigrado, MigradorFilaAntiga } from '../tipos';
import type {
  DadosPeriodo,
  PayloadBatida,
  PayloadPeriodo,
  PayloadSuplemento,
} from '../executores/suplementosConfinamentoReposicao';

export const CHAVE_BATIDAS_PENDENTES = 'pending_batches_queue';
export const CHAVE_BATIDAS_CONFLITO = 'batch_conflicts_queue';
export const CHAVE_CONFINAMENTOS = 'pending_confinements_queue';
export const CHAVE_REPOSICOES = 'pending_replacements_queue';
export const CHAVE_FILA_GENERICA = 'hermes_offline_queue';

/** Entidades da fila genérica que este migrador assume. */
export const ENTIDADES_DESTE_MIGRADOR = new Set(['supplement', 'confinement', 'replacement']);

/** Idade máxima do retrato `_backup` aproveitado (igual ao SyncEngine). */
const IDADE_MAXIMA_BACKUP_MS = 3_600_000;

/** Campos de controle das filas antigas que não fazem parte do registro. */
const CAMPOS_DE_CONTROLE = new Set([
  'id', 'retryCount', 'lastAttempt', 'syncError', 'createdAt', 'adiadoPor',
  'created_at', 'updated_at',
]);

// ─── Utilitários ───────────────────────────────────────────────────────────

/**
 * uuid determinístico a partir de um texto (mesma entrada → mesmo id), para
 * itens cujo id antigo não era chave de idempotência. Migrar duas vezes gera o
 * mesmo id, e a outbox não duplica.
 */
export function idDeterministico(origem: string): string {
  // cyrb128: 4 hashes de 32 bits, suficiente para não colidir entre filas locais.
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  const texto = `outbox-migracao:${origem}`;
  for (let i = 0; i < texto.length; i++) {
    const k = texto.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  const hex = [h1, h2, h3, h4].map((h) => (h >>> 0).toString(16).padStart(8, '0')).join('');
  // Formato uuid v4 (versão 4 e variante 10xx) para o servidor aceitar onde houver coluna uuid.
  const v = hex.slice(0, 12) + '4' + hex.slice(13, 16) +
    ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16) + hex.slice(17, 32);
  return `${v.slice(0, 8)}-${v.slice(8, 12)}-${v.slice(12, 16)}-${v.slice(16, 20)}-${v.slice(20, 32)}`;
}

function epoch(iso: unknown, padrao = Date.now()): number {
  if (typeof iso === 'number' && Number.isFinite(iso)) return iso;
  if (typeof iso === 'string') {
    const t = Date.parse(iso);
    if (Number.isFinite(t)) return t;
  }
  return padrao;
}

async function lerLista<T>(chave: string): Promise<T[]> {
  try {
    const v = await get<unknown>(chave);
    return Array.isArray(v) ? (v as T[]) : [];
  } catch {
    return [];
  }
}

function texto(v: unknown): string | undefined {
  return typeof v === 'string' && v ? v : undefined;
}

// ─── Batidas (batchSync) ───────────────────────────────────────────────────

interface BatidaPendenteAntiga {
  id: string;
  data: PayloadBatida;
  syncError?: string;
  createdAt?: string;
}

interface BatidaEmConflitoAntiga {
  id: string;
  data: PayloadBatida;
  motivo?: string;
  codigo?: string;
  createdAt?: string;
}

function batidaMigrada(id: string, data: PayloadBatida, createdAt?: string): ItemMigrado<PayloadBatida> {
  return {
    id,
    tipo: 'batida',
    payload: data,
    criadoEm: epoch(createdAt),
    usuarioId: texto(data?.created_by),
    farmId: texto(data?.farm_id),
  };
}

export const migradorBatidasPendentes: MigradorFilaAntiga = {
  nome: `IDB ${CHAVE_BATIDAS_PENDENTES}`,
  async ler() {
    const fila = await lerLista<BatidaPendenteAntiga>(CHAVE_BATIDAS_PENDENTES);
    // O id antigo é a idempotency_key de criar_batida: preservar evita debitar o estoque 2x.
    return fila.filter((b) => b && b.id && b.data).map((b) => batidaMigrada(b.id, b.data, b.createdAt));
  },
  async limpar() {
    await del(CHAVE_BATIDAS_PENDENTES);
  },
};

export const migradorBatidasEmConflito: MigradorFilaAntiga = {
  nome: `IDB ${CHAVE_BATIDAS_CONFLITO}`,
  async ler() {
    const lista = await lerLista<BatidaEmConflitoAntiga>(CHAVE_BATIDAS_CONFLITO);
    return lista
      .filter((c) => c && c.id && c.data)
      .map((c) => ({
        ...batidaMigrada(c.id, c.data, c.createdAt),
        falhou: { mensagem: c.motivo || 'O servidor recusou a batida.', codigo: c.codigo },
      }));
  },
  async limpar() {
    await del(CHAVE_BATIDAS_CONFLITO);
  },
};

// ─── Confinamento e reposição (SyncEngine) ─────────────────────────────────

interface ItemSyncEngineAntigo {
  id: string;
  createdAt?: string;
  [campo: string]: unknown;
}

interface FalhaSyncEngineAntiga {
  item: ItemSyncEngineAntigo;
  motivo?: string;
  erroOriginal?: string;
  codigo?: string;
  falhouEm?: string;
}

function dadosDoRegistro(origem: Record<string, unknown>): DadosPeriodo {
  const dados: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(origem)) {
    if (!CAMPOS_DE_CONTROLE.has(k) && v !== undefined) dados[k] = v;
  }
  return dados as DadosPeriodo;
}

function periodoMigrado(
  tipo: 'confinamento' | 'reposicao',
  item: ItemSyncEngineAntigo,
): ItemMigrado<PayloadPeriodo> {
  const dados = dadosDoRegistro(item);
  return {
    // O id antigo era a PK inserida (chave de idempotência do engine antigo).
    id: item.id,
    tipo,
    payload: { acao: 'salvar', dados },
    criadoEm: epoch(item.createdAt),
    farmId: texto(dados.farm_id),
  };
}

function criarMigradorSyncEngine(
  chave: string,
  tipo: 'confinamento' | 'reposicao',
): MigradorFilaAntiga {
  return {
    nome: `IDB ${chave} (+ _falhas, _backup)`,
    async ler() {
      const fila = (await lerLista<ItemSyncEngineAntigo>(chave)).filter((i) => i && i.id);
      const falhas = (await lerLista<FalhaSyncEngineAntiga>(`${chave}_falhas`)).filter(
        (f) => f && f.item && f.item.id,
      );

      const itens: ItemMigrado[] = fila.map((i) => periodoMigrado(tipo, i));
      const conhecidos = new Set(itens.map((i) => i.id));

      for (const f of falhas) {
        if (conhecidos.has(f.item.id)) continue;
        conhecidos.add(f.item.id);
        itens.push({
          ...periodoMigrado(tipo, f.item),
          falhou: {
            mensagem: f.motivo || f.erroOriginal || 'O servidor recusou o lançamento.',
            codigo: f.codigo,
          },
        });
      }

      // Retrato de um envio interrompido: só o que não está em lugar nenhum.
      try {
        const backup = await get<{ snapshot?: unknown; timestamp?: number } | undefined>(`${chave}_backup`);
        const recente =
          backup && typeof backup.timestamp === 'number' &&
          Date.now() - backup.timestamp <= IDADE_MAXIMA_BACKUP_MS;
        if (recente && Array.isArray(backup.snapshot)) {
          for (const i of backup.snapshot as ItemSyncEngineAntigo[]) {
            if (!i || !i.id || conhecidos.has(i.id)) continue;
            conhecidos.add(i.id);
            itens.push(periodoMigrado(tipo, i));
          }
        }
      } catch {
        // retrato ilegível: segue sem ele
      }

      return itens.sort((a, b) => a.criadoEm - b.criadoEm);
    },
    async limpar() {
      await del(chave);
      await del(`${chave}_falhas`);
      await del(`${chave}_backup`);
      await del(`${chave}_schedule`);
    },
  };
}

export const migradorConfinamentos = criarMigradorSyncEngine(CHAVE_CONFINAMENTOS, 'confinamento');
export const migradorReposicoes = criarMigradorSyncEngine(CHAVE_REPOSICOES, 'reposicao');

// ─── Fila genérica (localStorage) ──────────────────────────────────────────

interface OperacaoGenericaAntiga {
  id: string;
  entity: string;
  action: 'upsert' | 'delete' | string;
  payload: Record<string, unknown>;
  createdAt?: string;
}

function lerFilaGenerica(): OperacaoGenericaAntiga[] {
  try {
    const bruto = localStorage.getItem(CHAVE_FILA_GENERICA);
    if (!bruto) return [];
    const v = JSON.parse(bruto);
    return Array.isArray(v) ? (v as OperacaoGenericaAntiga[]) : [];
  } catch {
    return [];
  }
}

function eDesteMigrador(op: unknown): op is OperacaoGenericaAntiga {
  return !!op && typeof op === 'object' && ENTIDADES_DESTE_MIGRADOR.has((op as OperacaoGenericaAntiga).entity);
}

function converterOperacaoGenerica(op: OperacaoGenericaAntiga): ItemMigrado | null {
  const payload = op.payload && typeof op.payload === 'object' ? op.payload : {};
  const criadoEm = epoch(op.createdAt);
  // O id da operação não era chave de idempotência: id determinístico a partir dele.
  const idDaOperacao = idDeterministico(`${CHAVE_FILA_GENERICA}:${op.id}`);
  const farmId = texto(payload.farm_id);

  if (op.entity === 'supplement') {
    if (op.action === 'upsert') {
      // O id do suplemento foi gerado no cliente e é a chave do insert: preserva.
      const id = texto(payload.id) ?? idDaOperacao;
      const p: PayloadSuplemento = {
        acao: 'criar',
        id,
        farm_id: String(payload.farm_id ?? ''),
        name: String(payload.name ?? ''),
        consumption_g_day: Number(payload.consumption_g_day ?? 0),
      };
      return { id, tipo: 'suplemento', payload: p, criadoEm, farmId };
    }
    if (op.action === 'delete' && texto(payload.id)) {
      const p: PayloadSuplemento = { acao: 'excluir', id: String(payload.id) };
      return { id: idDaOperacao, tipo: 'suplemento', payload: p, criadoEm };
    }
    return null;
  }

  const tipo = op.entity === 'confinement' ? 'confinamento' : 'reposicao';
  if (op.action === 'upsert') {
    const p: PayloadPeriodo = { acao: 'salvar', dados: dadosDoRegistro(payload) };
    return { id: idDaOperacao, tipo, payload: p, criadoEm, farmId };
  }
  if (op.action === 'delete' && texto(payload.id)) {
    const p: PayloadPeriodo = { acao: 'excluir', id: String(payload.id) };
    return { id: idDaOperacao, tipo, payload: p, criadoEm };
  }
  return null;
}

export const migradorFilaGenerica: MigradorFilaAntiga = {
  nome: `localStorage ${CHAVE_FILA_GENERICA} (suplemento, confinamento, reposição)`,
  async ler() {
    return lerFilaGenerica()
      .filter(eDesteMigrador)
      .map(converterOperacaoGenerica)
      .filter((i): i is ItemMigrado => i !== null);
  },
  async limpar() {
    // Relê na hora (síncrono) e tira só as entradas deste migrador:
    // lote, nascimento e o que mais houver continuam para o outro migrador.
    let bruto: unknown;
    try {
      const texto = localStorage.getItem(CHAVE_FILA_GENERICA);
      if (!texto) return;
      bruto = JSON.parse(texto);
    } catch {
      return; // ilegível: não é nosso para apagar
    }
    if (!Array.isArray(bruto)) return;
    const resto = bruto.filter((op) => !eDesteMigrador(op));
    if (resto.length === bruto.length) return;
    if (resto.length === 0) localStorage.removeItem(CHAVE_FILA_GENERICA);
    else localStorage.setItem(CHAVE_FILA_GENERICA, JSON.stringify(resto));
  },
};

export const migradoresSuplementosConfinamentoReposicao: MigradorFilaAntiga[] = [
  migradorBatidasPendentes,
  migradorBatidasEmConflito,
  migradorConfinamentos,
  migradorReposicoes,
  migradorFilaGenerica,
];
