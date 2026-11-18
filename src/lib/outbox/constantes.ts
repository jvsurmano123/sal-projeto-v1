/** Constantes da outbox (reexportadas por `index.ts`). */

/** Limite duro de itens. Acima disso `enfileirar` lança `ErroOutboxCheia`. */
export const LIMITE_OUTBOX = 5000;
/** A partir daqui a UI avisa que há muito acumulado. */
export const AVISO_OUTBOX = 500;
/** Disparado em `window` quando algum item subiu (as telas re-buscam os dados). */
export const EVENTO_DADOS_ENVIADOS = 'app:data-synced';

/** Backoff de erro temporário: base, multiplicador 2, teto. */
export const BACKOFF_BASE_MS = 30_000;
export const BACKOFF_TETO_MS = 30 * 60_000;
/** Jitter máximo, em fração do atraso (10%). */
export const BACKOFF_JITTER = 0.1;

/**
 * Teto de tentativas automáticas de erro temporário (~2 h de backoff somado).
 * Ao estourar, o item vai para `falhou` e deixa de segurar a fila. Erros
 * `sem-rede`/`sem-sessao` não contam tentativa.
 */
export const MAX_TENTATIVAS_TEMPORARIO = 8;

/** Disparo periódico com o app visível. */
export const INTERVALO_PROCESSAMENTO_MS = 60_000;

/** Abaixo disso de espaço livre, `enfileirar` lança `ErroSemEspaco`. */
export const ESPACO_MINIMO_BYTES = 1024 * 1024;

/** Versão do JSON de `exportarPendencias`. */
export const VERSAO_EXPORTACAO = 1;
