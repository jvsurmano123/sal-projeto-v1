/**
 * Migração das filas antigas (idb-keyval) do Modo Campo e da transferência
 * para a outbox única.
 *
 * Filas lidas (formato do antigo `SyncEngine`):
 * - `<chave>`          → itens ainda não enviados (entram como pendentes);
 * - `<chave>_falhas`   → `FalhaDeSync[]` (entram como `falhou`, com o motivo);
 * - `<chave>_backup`   → `{ snapshot, timestamp }`: só os itens que não estão
 *                        nas outras duas e só se o backup tiver menos de 1 h
 *                        (mesma regra do antigo `recoverFromBackup`; o backup é
 *                        uma cópia da fila antes da rodada de envio, então
 *                        itens que só existem nele em geral já subiram);
 * - `<chave>_schedule` → só um horário de reenvio, sem itens: apenas apagado.
 *
 * O id do item novo é a chave de idempotência que o servidor já conhece:
 * - abastecimento: o id do item (PK de `distributions`);
 * - transferência: o id da TRANSFERÊNCIA (`payload.id` = `p_transferencia_id`),
 *   não o id do item da fila antiga, que era outro uuid.
 */
import { get } from 'idb-keyval';
import type { ItemMigrado, MigradorFilaAntiga } from '../tipos';
import type { PayloadAbastecimento, PayloadTransferencia } from '../executores/campoETransferencia';
import {
  impressao,
  limparFilaIdb,
  novoRegistro,
  registrarNaoConvertidas,
  type RegistroDeLeitura,
} from './leituraSegura';

export const CHAVE_FILA_ABASTECIMENTO = 'pending_distributions_queue';
export const CHAVE_FILA_TRANSFERENCIA = 'transfer_sync_queue';

const IDADE_MAXIMA_BACKUP_MS = 3_600_000;

/** Falha como o antigo `SyncEngine` gravava. */
interface FalhaAntiga<T> {
  item: T;
  motivo?: string;
  erroOriginal?: string;
  codigo?: string;
  falhouEm?: string;
}

interface BackupAntigo<T> {
  snapshot?: T[];
  timestamp?: number;
}

/** Item da antiga `pending_distributions_queue`. */
interface AbastecimentoAntigo extends Partial<PayloadAbastecimento> {
  id?: string;
  retryCount?: number;
  lastAttempt?: string;
  syncError?: string;
  createdAt?: string;
  adiadoPor?: string;
}

/** Item da antiga `transfer_sync_queue` (`SyncQueueItem`). */
interface TransferenciaAntiga {
  id?: string;
  tipo?: string;
  payload?: PayloadTransferencia;
  created_at?: string;
}

function epoch(...datas: Array<string | number | null | undefined>): number {
  for (const d of datas) {
    if (typeof d === 'number' && Number.isFinite(d)) return d;
    if (typeof d === 'string') {
      const ms = Date.parse(d);
      if (!Number.isNaN(ms)) return ms;
    }
  }
  return Date.now();
}

/**
 * Lê uma fila antiga completa (fila, falhas e backup recente) já convertida.
 * Registra em `registro` a impressão de cada entrada que converteu (é só isso
 * que `limpar()` remove) e contabiliza as que não converteram.
 */
async function lerFilaAntiga<T, P>(
  chave: string,
  converter: (item: T) => ItemMigrado<P> | null,
  comFalha: (item: ItemMigrado<P>, falha: FalhaAntiga<T>) => ItemMigrado<P>,
  registro: RegistroDeLeitura,
): Promise<{ fila: ItemMigrado<P>[]; falhas: ItemMigrado<P>[]; backup: ItemMigrado<P>[]; descartadas: number }> {
  const [filaBruta, falhasBrutas, backupBruto] = await Promise.all([
    get<unknown>(chave),
    get<unknown>(`${chave}_falhas`),
    get<BackupAntigo<T> | null>(`${chave}_backup`),
  ]);
  let descartadas = 0;
  const lerSecao = <E>(
    bruto: unknown,
    secao: Set<string>,
    converterEntrada: (e: E) => ItemMigrado<P> | null,
  ): ItemMigrado<P>[] => {
    if (bruto === undefined || bruto === null) return [];
    if (!Array.isArray(bruto)) {
      descartadas++; // formato inesperado: fica onde está
      return [];
    }
    const itens: ItemMigrado<P>[] = [];
    for (const entrada of bruto) {
      const item = entrada && typeof entrada === 'object' ? converterEntrada(entrada as E) : null;
      if (item) {
        secao.add(impressao(entrada));
        itens.push(item);
      } else {
        descartadas++;
      }
    }
    return itens;
  };

  const fila = lerSecao<T>(filaBruta, registro.fila, converter);
  const falhas = lerSecao<FalhaAntiga<T>>(falhasBrutas, registro.falhas, (f) => {
    const item = f.item && typeof f.item === 'object' ? converter(f.item) : null;
    return item ? comFalha(item, f) : null;
  });

  let backup: ItemMigrado<P>[] = [];
  if (
    backupBruto &&
    typeof backupBruto === 'object' &&
    typeof backupBruto.timestamp === 'number' &&
    Date.now() - backupBruto.timestamp <= IDADE_MAXIMA_BACKUP_MS &&
    Array.isArray(backupBruto.snapshot)
  ) {
    backup = lerSecao<T>(backupBruto.snapshot, registro.backup, converter);
  }
  return { fila, falhas, backup, descartadas };
}

/**
 * Junta fila, falhas e backup sem repetir id. A fila ganha (o item pode ter
 * voltado das falhas por "tentar de novo"), depois as falhas, depois o backup.
 */
function juntar(
  fila: ItemMigrado[],
  falhas: ItemMigrado[],
  backup: ItemMigrado[],
): ItemMigrado[] {
  const porId = new Map<string, ItemMigrado>();
  for (const item of [...fila, ...falhas, ...backup]) {
    if (!porId.has(item.id)) porId.set(item.id, item);
  }
  return [...porId.values()].sort((a, b) => a.criadoEm - b.criadoEm);
}

// ─── Abastecimento ─────────────────────────────────────────────────────────

function converterAbastecimento(antigo: AbastecimentoAntigo): ItemMigrado<PayloadAbastecimento> | null {
  if (!antigo.id || !antigo.lot_id) return null;
  const { id, createdAt } = antigo;
  // Campos de controle da fila antiga não vão para o payload.
  const resto: Record<string, unknown> = { ...antigo };
  for (const campo of ['id', 'retryCount', 'lastAttempt', 'syncError', 'createdAt', 'adiadoPor']) {
    delete resto[campo];
  }
  const payload = resto as unknown as PayloadAbastecimento;
  return {
    id,
    tipo: 'abastecimento',
    payload,
    criadoEm: epoch(createdAt, payload.delivery_date),
    usuarioId: payload.delivered_by ?? undefined,
    farmId: payload.farm_id ?? undefined,
  };
}

function criarMigradorAbastecimento(): MigradorFilaAntiga {
  let lidas: RegistroDeLeitura = novoRegistro();
  const nome = `IDB ${CHAVE_FILA_ABASTECIMENTO}`;
  return {
    nome,
    async ler() {
      lidas = novoRegistro();
      const { fila, falhas, backup, descartadas } = await lerFilaAntiga<AbastecimentoAntigo, PayloadAbastecimento>(
        CHAVE_FILA_ABASTECIMENTO,
        converterAbastecimento,
        (item, f) => ({
          ...item,
          falhou: {
            mensagem: f.motivo || f.erroOriginal || 'O servidor recusou este abastecimento.',
            codigo: f.codigo,
          },
        }),
        lidas,
      );
      registrarNaoConvertidas(nome, descartadas);
      return juntar(fila, falhas, backup);
    },
    // Só o que foi lido sai; o que não converteu continua na chave antiga.
    limpar: () => limparFilaIdb(CHAVE_FILA_ABASTECIMENTO, lidas),
  };
}

export const migradorAbastecimento: MigradorFilaAntiga = criarMigradorAbastecimento();

// ─── Transferência ─────────────────────────────────────────────────────────

/** O antigo TransferSync gravava o código como `RECUSA:CODIGO`. */
const PREFIXO_RECUSA = 'RECUSA:';
/** Falhas de versões ainda mais antigas: `erroOriginal` = "CODIGO: texto". */
const PADRAO_RECUSA_LEGADA = /^([A-Z][A-Z0-9_]+): ([\s\S]*)$/;

function converterTransferencia(antigo: TransferenciaAntiga): ItemMigrado<PayloadTransferencia> | null {
  const t = antigo.payload;
  if (!t || typeof t !== 'object' || !t.pasture_origem_id) return null;
  // Sem id na transferência (não deveria acontecer): usa o do item da fila.
  const id = t.id || antigo.id;
  if (!id) return null;
  return {
    id,
    tipo: 'transferencia',
    payload: t.id ? t : { ...t, id },
    criadoEm: epoch(antigo.created_at, t.created_at),
    usuarioId: t.usuario_id || undefined,
    farmId: t.farm_id || undefined,
  };
}

function motivoDaFalhaDeTransferencia(f: FalhaAntiga<TransferenciaAntiga>): {
  mensagem: string;
  codigo?: string;
} {
  const legada = PADRAO_RECUSA_LEGADA.exec(f.erroOriginal ?? '') ?? PADRAO_RECUSA_LEGADA.exec(f.motivo ?? '');
  const codigo = f.codigo?.startsWith(PREFIXO_RECUSA)
    ? f.codigo.slice(PREFIXO_RECUSA.length)
    : legada
      ? legada[1]
      : f.codigo;
  const mensagem = legada ? legada[2] : f.motivo || f.erroOriginal;
  return {
    mensagem: mensagem?.trim() || 'O servidor recusou esta transferência.',
    codigo: codigo || undefined,
  };
}

function criarMigradorTransferencia(): MigradorFilaAntiga {
  let lidas: RegistroDeLeitura = novoRegistro();
  const nome = `IDB ${CHAVE_FILA_TRANSFERENCIA}`;
  return {
    nome,
    async ler() {
      lidas = novoRegistro();
      const { fila, falhas, backup, descartadas } = await lerFilaAntiga<TransferenciaAntiga, PayloadTransferencia>(
        CHAVE_FILA_TRANSFERENCIA,
        converterTransferencia,
        (item, f) => ({ ...item, falhou: motivoDaFalhaDeTransferencia(f) }),
        lidas,
      );
      registrarNaoConvertidas(nome, descartadas);
      return juntar(fila, falhas, backup);
    },
    limpar: () => limparFilaIdb(CHAVE_FILA_TRANSFERENCIA, lidas),
  };
}

export const migradorTransferencia: MigradorFilaAntiga = criarMigradorTransferencia();

export const migradoresCampoETransferencia: MigradorFilaAntiga[] = [
  migradorAbastecimento,
  migradorTransferencia,
];
