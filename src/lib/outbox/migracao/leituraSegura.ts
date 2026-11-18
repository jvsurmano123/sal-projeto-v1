/**
 * Apoio comum aos migradores das filas antigas: garante que `limpar()` remova
 * SOMENTE o que `ler()` converteu (e entregou à outbox), nunca a chave inteira.
 *
 * - `ler()` registra, por seção (`fila`, `falhas`, `backup`), a "impressão" de
 *   cada entrada bruta que converteu;
 * - `limpar()` relê a chave NA HORA e tira só as entradas registradas: uma
 *   entrada gravada entre `ler()` e `limpar()` (aba antiga ainda aberta) e uma
 *   entrada que não converteu PERMANECEM na chave antiga;
 * - `_backup`/`_schedule` só são apagados quando não sobrou nada na fila nem
 *   nas falhas.
 *
 * Idempotência por id: se `limpar()` não chegar a rodar, o próximo `ler()`
 * devolve os mesmos ids e o núcleo (`processador.migrar`, via `CHAVE_MIGRADOS`
 * e `naFila`) não duplica.
 */
import { del, get, update } from 'idb-keyval';

/** Idade máxima (1 hora) de um `_backup` da fila antiga para ainda valer como fonte de itens. */
export const IDADE_MAXIMA_BACKUP_MS = 3_600_000;

/** Impressão estável de uma entrada bruta (identifica "a mesma entrada" ao reler). */
export function impressao(entrada: unknown): string {
  try {
    return JSON.stringify(entrada) ?? '';
  } catch {
    return '';
  }
}

export interface RegistroDeLeitura {
  fila: Set<string>;
  falhas: Set<string>;
  backup: Set<string>;
}

export function novoRegistro(): RegistroDeLeitura {
  return { fila: new Set(), falhas: new Set(), backup: new Set() };
}

// ─── Diagnóstico do que não converteu ──────────────────────────────────────

const naoConvertidas = new Map<string, number>();

/** Quantas entradas cada migrador não conseguiu converter na última leitura. */
export function naoConvertidasPorMigrador(): Record<string, number> {
  return Object.fromEntries(naoConvertidas);
}

/** Registra (contador + console.warn) as entradas que ficaram na fila antiga. */
export function registrarNaoConvertidas(nome: string, quantidade: number): void {
  naoConvertidas.set(nome, quantidade);
  if (quantidade > 0) {
    console.warn(
      `[outbox] migração "${nome}": ${quantidade} lançamento(s) antigo(s) não puderam ser lidos e continuam na fila antiga (não foram apagados).`,
    );
  }
}

// ─── Limpeza seletiva ──────────────────────────────────────────────────────

/** Remove de uma chave-lista IDB as entradas lidas (atomicamente). Devolve quantas restaram. */
export async function removerLidasDaChave(chave: string, lidas: Set<string>): Promise<number> {
  let restantes = 0;
  const existe = (await get<unknown>(chave)) != null; // idb-keyval real: undefined; mock dos testes: null
  if (!existe) return 0;
  await update<unknown>(chave, (atual) => {
    if (!Array.isArray(atual)) {
      restantes = 1; // formato inesperado: não é nosso para apagar
      return atual;
    }
    const sobra = lidas.size === 0 ? atual : atual.filter((e) => !lidas.has(impressao(e)));
    restantes = sobra.length;
    return sobra;
  });
  if (restantes === 0) {
    // Só apaga se continuar vazia (algo pode ter sido gravado desde o update).
    const agora = await get<unknown>(chave);
    if (Array.isArray(agora) && agora.length === 0) await del(chave);
    else if (agora != null) restantes = Array.isArray(agora) ? agora.length : 1;
  }
  return restantes;
}

/**
 * Limpeza das três chaves de uma fila IDB do `SyncEngine`/transferência:
 * `<chave>`, `<chave>_falhas`, `<chave>_backup` (+ `_schedule`).
 */
export async function limparFilaIdb(chave: string, lidas: RegistroDeLeitura): Promise<void> {
  const naFila = await removerLidasDaChave(chave, lidas.fila);
  const nasFalhas = await removerLidasDaChave(`${chave}_falhas`, lidas.falhas);

  const chaveBackup = `${chave}_backup`;
  let nobackup = 0;
  const backup = await get<{ snapshot?: unknown; timestamp?: number } | undefined>(chaveBackup);
  if (backup != null) {
    if (naFila + nasFalhas > 0) {
      nobackup = 1; // ainda há o que reler: não mexe no retrato nem no horário
    } else if (backup && typeof backup === 'object' && Array.isArray(backup.snapshot)) {
      // Itens do retrato que não foram lidos (não converteram) permanecem.
      const sobra = backup.snapshot.filter((e) => !lidas.backup.has(impressao(e)));
      const idade = typeof backup.timestamp === 'number' ? Date.now() - backup.timestamp : Infinity;
      if (sobra.length > 0 && idade <= IDADE_MAXIMA_BACKUP_MS) {
        await update<unknown>(chaveBackup, (atual) => {
          const a = atual as { snapshot?: unknown[] } | undefined;
          if (!a || !Array.isArray(a.snapshot)) return atual;
          return { ...a, snapshot: a.snapshot.filter((e) => !lidas.backup.has(impressao(e))) };
        });
        nobackup = sobra.length;
      } else {
        await del(chaveBackup);
      }
    } else {
      await del(chaveBackup); // retrato sem snapshot: nada a preservar
    }
  }

  if (naFila + nasFalhas + nobackup === 0) await del(`${chave}_schedule`);
}

// ─── Fila genérica (localStorage) ──────────────────────────────────────────

/**
 * Relê `hermes_offline_queue` agora e remove só as entradas lidas por este
 * migrador. Síncrono entre o `getItem` e o `setItem` (sem corrida na aba).
 */
export function limparFilaLocalStorage(chave: string, lidas: Set<string>): void {
  if (lidas.size === 0) return;
  let bruto: unknown;
  try {
    const texto = localStorage.getItem(chave);
    if (!texto) return;
    bruto = JSON.parse(texto);
  } catch {
    return; // ilegível: não é nosso para apagar
  }
  if (!Array.isArray(bruto)) return;
  const resto = bruto.filter((op) => !lidas.has(impressao(op)));
  if (resto.length === bruto.length) return;
  if (resto.length === 0) localStorage.removeItem(chave);
  else localStorage.setItem(chave, JSON.stringify(resto));
}
