/**
 * Migração das filas antigas do REBANHO para a outbox única.
 *
 * (a) IndexedDB (idb-keyval) da `mortalitySync` — chave `pending_deaths_queue`:
 *     fila normal, `<chave>_falhas` (entram como `falhou`, com o motivo),
 *     `<chave>_backup` (retrato tirado antes de um envio; só itens que não
 *     estão na fila nem nas falhas e com menos de 1 h, como fazia o
 *     SyncEngine) e `<chave>_schedule` (só é apagada).
 * (b) localStorage `hermes_offline_queue` — SÓ as entidades `lot` e `birth`.
 *     As demais (supplement, confinement, replacement…) são de outro migrador;
 *     `limpar()` regrava a chave preservando-as.
 *
 * Ids: quando o id antigo já era a chave de idempotência enviada ao servidor
 * (morte, nascimento, id do lote criado), ele é preservado. Nos outros casos
 * (edição/exclusão de lote, reversão de nascimento) o id é derivado do id da
 * operação antiga de forma determinística, então rodar a migração duas vezes
 * não duplica nada (a outbox ignora id repetido).
 *
 * Os migradores NÃO apagam nada em `ler()`: o núcleo chama `limpar()` só
 * depois de gravar os itens na outbox.
 */
import { get } from 'idb-keyval';
import type { BirthInput, DeathInput } from '@/types';
import {
  IDADE_MAXIMA_BACKUP_MS,
  impressao,
  limparFilaIdb,
  novoRegistro,
  registrarNaoConvertidas,
  type RegistroDeLeitura,
} from './leituraSegura';
import type { ItemMigrado, MigradorFilaAntiga } from '../tipos';
import type {
  PayloadLoteCriar,
  PayloadLoteEditar,
  PayloadLoteExcluir,
  PayloadMorte,
  PayloadNascimento,
  PayloadNascimentoReverter,
  LoteNovo,
} from '../executores/rebanho';

// ─── Id determinístico ─────────────────────────────────────────────────────

/** FNV-1a de 32 bits com semente (puro JS: não depende de crypto.subtle). */
function fnv1a(texto: string, semente: number): number {
  let h = (0x811c9dc5 ^ semente) >>> 0;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * uuid (formato 8-4-4-4-12, versão 5 / variante RFC) derivado de um texto.
 * Mesmo texto → mesmo id. Usado só quando o id antigo não era chave de
 * idempotência no servidor (então basta ser estável e único na outbox).
 */
export function idDeterministico(origem: string): string {
  const hex = [0x9e3779b9, 0x85ebca6b, 0xc2b2ae35, 0x27d4eb2f]
    .map((s) => fnv1a(origem, s).toString(16).padStart(8, '0'))
    .join('');
  const v = hex.slice(12, 16).replace(/^./, '5');
  const variante = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16) + hex.slice(17, 20);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${v}-${variante}-${hex.slice(20, 32)}`;
}

function epoch(iso: unknown): number {
  const t = typeof iso === 'string' ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? t : Date.now();
}

const PREFIXO_RECUSA = /^\[RECUSADO\]\s*/;

// ─── (a) IDB da mortalitySync ──────────────────────────────────────────────

/** `storageKey` do antigo MortalitySyncEngine (já removido). */
export const CHAVE_IDB_MORTES = 'pending_deaths_queue';

interface MorteAntiga {
  id: string;
  farm_id: string;
  input: DeathInput;
  registered_by: string;
  registered_by_name: string;
  idempotency_key?: string;
  createdAt?: string;
}

interface FalhaAntiga {
  item: MorteAntiga;
  motivo?: string;
  erroOriginal?: string;
  codigo?: string;
  falhouEm?: string;
}

async function lerIdb<T>(chave: string): Promise<T | undefined> {
  try {
    const valor = await get<T>(chave);
    return valor ?? undefined;
  } catch {
    return undefined;
  }
}

function chaveDaMorte(m: MorteAntiga): string {
  return m.idempotency_key || m.input?.idempotency_key || m.id;
}

function morteMigrada(m: MorteAntiga): ItemMigrado<PayloadMorte> | null {
  if (!m || typeof m !== 'object' || !m.input) return null;
  const id = chaveDaMorte(m);
  return {
    id,
    tipo: 'morte',
    payload: {
      farm_id: m.farm_id,
      input: { ...m.input, idempotency_key: id },
      registered_by: m.registered_by,
      registered_by_name: m.registered_by_name,
    },
    criadoEm: epoch(m.createdAt),
    usuarioId: m.registered_by,
    farmId: m.farm_id,
  };
}

function criarMigradorMortesIdb(): MigradorFilaAntiga {
  let lidas: RegistroDeLeitura = novoRegistro();
  const nome = `IDB ${CHAVE_IDB_MORTES}`;
  return {
    nome,
    async ler() {
      lidas = novoRegistro();
      const fila = await lerIdb<unknown>(CHAVE_IDB_MORTES);
      const falhas = await lerIdb<unknown>(`${CHAVE_IDB_MORTES}_falhas`);
      const backup = await lerIdb<{ snapshot?: unknown; timestamp?: number }>(`${CHAVE_IDB_MORTES}_backup`);

      const itens: ItemMigrado[] = [];
      const vistos = new Set<string>();
      let naoConvertidas = 0;
      const adicionar = (item: ItemMigrado | null) => {
        if (!item || vistos.has(item.id)) return;
        vistos.add(item.id);
        itens.push(item);
      };

      for (const m of Array.isArray(fila) ? fila : []) {
        const item = morteMigrada(m as MorteAntiga);
        if (item) lidas.fila.add(impressao(m));
        else naoConvertidas++;
        adicionar(item);
      }

      for (const f of Array.isArray(falhas) ? (falhas as FalhaAntiga[]) : []) {
        const base = morteMigrada(f?.item);
        if (!base) {
          naoConvertidas++;
          continue;
        }
        lidas.falhas.add(impressao(f));
        const mensagem = (f.motivo || f.erroOriginal || 'O servidor recusou o registro.').replace(PREFIXO_RECUSA, '');
        adicionar({ ...base, falhou: { mensagem, codigo: f.codigo } });
      }

      if (backup && Array.isArray(backup.snapshot) && Date.now() - (backup.timestamp ?? 0) <= IDADE_MAXIMA_BACKUP_MS) {
        for (const m of backup.snapshot as MorteAntiga[]) {
          const item = morteMigrada(m);
          if (item) lidas.backup.add(impressao(m));
          else naoConvertidas++;
          adicionar(item);
        }
      }

      registrarNaoConvertidas(nome, naoConvertidas);
      itens.sort((a, b) => a.criadoEm - b.criadoEm);
      return itens;
    },
    // Só o que foi lido e entregue à outbox sai; o resto permanece na chave antiga.
    limpar: () => limparFilaIdb(CHAVE_IDB_MORTES, lidas),
  };
}

export const migradorMortesIdb: MigradorFilaAntiga = criarMigradorMortesIdb();

// ─── (b) localStorage hermes_offline_queue (lot e birth) ───────────────────

export const CHAVE_FILA_GENERICA = 'hermes_offline_queue';
/** Entidades da fila genérica que são deste migrador. */
const ENTIDADES_REBANHO = new Set(['lot', 'birth']);

interface OperacaoAntiga {
  id: string;
  entity: string;
  action: 'upsert' | 'delete';
  payload: Record<string, unknown>;
  createdAt?: string;
}

function lerFilaGenerica(): unknown[] {
  try {
    const bruto = localStorage.getItem(CHAVE_FILA_GENERICA);
    if (!bruto) return [];
    const lista = JSON.parse(bruto);
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

function ehDoRebanho(op: unknown): op is OperacaoAntiga {
  return (
    !!op &&
    typeof op === 'object' &&
    ENTIDADES_REBANHO.has((op as OperacaoAntiga).entity) &&
    typeof (op as OperacaoAntiga).id === 'string'
  );
}

function texto(v: unknown): string | undefined {
  return typeof v === 'string' && v ? v : undefined;
}

function converterLote(op: OperacaoAntiga): ItemMigrado | null {
  const p = op.payload ?? {};
  const loteId = texto(p.id);
  const farmId = texto(p.farm_id);
  const criadoEm = epoch(op.createdAt);
  if (!loteId) return null;

  if (op.action === 'delete') {
    const payload: PayloadLoteExcluir = {
      lote_id: loteId,
      farm_id: farmId,
      motivo: texto(p.motivo) ?? null,
      // Operações enfileiradas antes da 0030 não têm o campo: sem confirmação
      zerar_animais: p.zerar_animais === true,
    };
    return { id: idDeterministico(`hermes:${op.id}`), tipo: 'lote_excluir', payload, criadoEm, farmId };
  }

  if (p._modo === 'update') {
    const campos: Record<string, unknown> = { ...p };
    delete campos._modo;
    delete campos.id;
    delete campos.farm_id;
    delete campos.animal_count;
    const payload: PayloadLoteEditar = {
      lote_id: loteId,
      farm_id: farmId,
      campos,
      nome: texto(p.name),
    };
    return { id: idDeterministico(`hermes:${op.id}`), tipo: 'lote_editar', payload, criadoEm, farmId };
  }

  // Lote criado offline (pode ter edições já juntadas): o id do lote é a chave
  const lote: Record<string, unknown> = { ...p };
  delete lote._modo;
  const payload: PayloadLoteCriar = {
    lote: {
      ...(lote as LoteNovo),
      id: loteId,
      farm_id: farmId ?? (lote.farm_id as string),
      name: String(lote.name ?? ''),
      pasture_id: (lote.pasture_id as string | null | undefined) ?? null,
    },
  };
  return { id: loteId, tipo: 'lote_criar', payload, criadoEm, farmId };
}

function converterNascimento(op: OperacaoAntiga): ItemMigrado | null {
  const p = op.payload ?? {};
  const criadoEm = epoch(op.createdAt);

  if (op.action === 'delete') {
    const birthId = texto(p.id);
    if (!birthId) return null;
    const payload: PayloadNascimentoReverter = { birth_id: birthId, farm_id: texto(p.farm_id) };
    return {
      id: idDeterministico(`hermes:${op.id}`),
      tipo: 'nascimento_reverter',
      payload,
      criadoEm,
      farmId: payload.farm_id,
    };
  }

  const input = p.input as BirthInput | undefined;
  if (!input || typeof input !== 'object') return null;
  // A chave que já foi (ou iria) para registrar_nascimento: preservada
  const chave = texto(p.idempotency_key) ?? texto(input.idempotency_key) ?? texto(p.id);
  if (!chave) return null;
  const payload: PayloadNascimento = {
    farm_id: String(p.farm_id ?? ''),
    input: { ...input, idempotency_key: chave },
    registered_by: String(p.registered_by ?? ''),
    registered_by_name: String(p.registered_by_name ?? ''),
  };
  return {
    id: chave,
    tipo: 'nascimento',
    payload,
    criadoEm: epoch(p.createdAt ?? op.createdAt),
    usuarioId: texto(p.registered_by),
    farmId: texto(p.farm_id),
  };
}

/** ids das operações antigas devolvidas pelo último `ler()` (são as que `limpar()` tira). */
let operacoesLidas = new Set<string>();

export const migradorFilaGenericaRebanho: MigradorFilaAntiga = {
  nome: `localStorage ${CHAVE_FILA_GENERICA} (lot, birth)`,
  async ler() {
    const ops = lerFilaGenerica().filter(ehDoRebanho);
    const itens: ItemMigrado[] = [];
    const vistos = new Set<string>();
    operacoesLidas = new Set();
    for (const op of ops) {
      const item = op.entity === 'lot' ? converterLote(op) : converterNascimento(op);
      // Operação ilegível: não é apagada, para não sumir em silêncio
      if (!item) continue;
      operacoesLidas.add(op.id);
      if (vistos.has(item.id)) continue;
      vistos.add(item.id);
      itens.push(item);
    }
    itens.sort((a, b) => a.criadoEm - b.criadoEm);
    return itens;
  },
  async limpar() {
    if (operacoesLidas.size === 0) return;
    // Lê de novo agora: outro migrador pode ter mexido na chave entre ler() e limpar()
    const restantes = lerFilaGenerica().filter(
      (op) => !(ehDoRebanho(op) && operacoesLidas.has(op.id)),
    );
    try {
      if (restantes.length === 0) localStorage.removeItem(CHAVE_FILA_GENERICA);
      else localStorage.setItem(CHAVE_FILA_GENERICA, JSON.stringify(restantes));
    } finally {
      operacoesLidas = new Set();
    }
  },
};

export const migradoresRebanho: MigradorFilaAntiga[] = [migradorMortesIdb, migradorFilaGenericaRebanho];
