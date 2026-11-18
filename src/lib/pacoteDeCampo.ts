/**
 * Pacote de campo — download e gatilhos de atualização do banco local.
 *
 * O peão conecta uma vez na sede e vai trabalhar dias sem sinal. Tudo o que
 * as telas de campo leem vem de UM pacote (RPC `pacote_de_campo`), gravado de
 * forma atômica por `gravarPacote` (`src/lib/bancoLocal.ts`): ou o pacote novo
 * entra inteiro, ou os dados antigos ficam como estavam. Nada aqui apaga dado
 * por idade.
 *
 * Gatilhos (`iniciarAtualizacaoAutomatica`):
 * 1. migra o cache antigo do CacheEngine (uma vez por escopo);
 * 2. baixa logo (login ou abertura do app);
 * 3. baixa quando a rede volta (`online`);
 * 4. ao voltar para o app (`visibilitychange`), baixa se o pacote tem mais de 1 h;
 * 5. baixa depois que as filas de envio sincronizam (`app:data-synced`);
 * 6. quando a sessão fica pronta (`app:sessao-pronta`, token renovado), baixa
 *    se o pacote tem mais de 1 h. É condicional de propósito: o próprio
 *    download chama `garantirSessaoPronta`, que dispara esse evento a cada
 *    sucesso; incondicional, viraria um laço de downloads.
 */
import { supabase } from './supabase';
import { escopoDe, gravarPacote, lerMeta, PacoteSuspeitoError, type Escopo, type MetaEscopo, type PerfilDoPacote } from './bancoLocal';
import { temInternetDeVerdade } from './rede';
import { EVENTO_SESSAO_PRONTA, garantirSessaoPronta } from './sessaoPronta';
import { migrarCacheAntigo } from './migrarCacheAntigo';

/** Disparado em `window` quando um pacote novo foi gravado. `detail: { escopo, meta }`. */
export const EVENTO_PACOTE_ATUALIZADO = 'app:pacote-de-campo-atualizado';

/** Ao voltar para o app, baixa de novo se o pacote passou desta idade. */
export const IDADE_MAXIMA_AO_VOLTAR_MS = 60 * 60 * 1000; // 1 h

/** Tempo máximo da RPC (no 3G um pacote grande demora). */
export const TIMEOUT_RPC_PACOTE_MS = 90_000;

/** Debounce dos gatilhos automáticos. */
export const DEBOUNCE_GATILHOS_MS = 2_000;

export interface AlvoPacote {
  farmId: string;
  userId: string;
}

export type ResultadoAtualizacao =
  | { ok: true; meta: MetaEscopo }
  | {
      ok: false;
      /**
       * `em-andamento` fica reservado: hoje a chamada simultânea recebe a
       * mesma promessa da que já está rodando, em vez desse motivo.
       */
      motivo: 'sem-internet' | 'sem-sessao' | 'em-andamento' | 'erro' | 'pacote-suspeito'
        // O aparelho está sem espaço: gravar o pacote estourou a cota (os dados antigos ficam).
        | 'sem-espaco';
      erro?: string;
    };

/** Mensagem da UI quando o servidor devolve pacote vazio e o aparelho mantém os dados antigos. */
export const MENSAGEM_PACOTE_VAZIO =
  'O servidor devolveu um pacote vazio — confira seus vínculos de retiro. Os dados que já estavam no aparelho foram mantidos.';

export interface DetalheEventoPacote {
  escopo: Escopo;
  meta: MetaEscopo;
}

// ─── Estado compartilhado (para os hooks, via useSyncExternalStore) ──────────

export interface EstadoAtualizacao {
  atualizando: boolean;
  ultimoResultado: ResultadoAtualizacao | null;
}

const ESTADO_INICIAL: EstadoAtualizacao = Object.freeze({ atualizando: false, ultimoResultado: null });
const estados = new Map<Escopo, EstadoAtualizacao>();
const ouvintes = new Set<() => void>();

function definirEstado(escopo: Escopo, parcial: Partial<EstadoAtualizacao>): void {
  const atual = estados.get(escopo) ?? ESTADO_INICIAL;
  estados.set(escopo, { ...atual, ...parcial });
  for (const ouvinte of ouvintes) ouvinte();
}

/** Estado do download do escopo. A referência só muda quando o estado muda. */
export function estadoDaAtualizacao(escopo: Escopo | null): EstadoAtualizacao {
  if (!escopo) return ESTADO_INICIAL;
  return estados.get(escopo) ?? ESTADO_INICIAL;
}

/** Assina mudanças do estado de qualquer escopo. Devolve a função que cancela. */
export function assinarEstadoDaAtualizacao(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

// ─── Download ────────────────────────────────────────────────────────────────

/** Execução em andamento por escopo (uma de cada vez). */
const emAndamento = new Map<Escopo, Promise<ResultadoAtualizacao>>();
/** Execução forçada enfileirada para depois da atual (no máximo uma por escopo). */
const enfileirada = new Map<Escopo, Promise<ResultadoAtualizacao>>();

let pediuPersistencia = false;

function mensagemDe(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) return String((err as { message: unknown }).message);
  return String(err);
}

function pacoteVazio(data: unknown): boolean {
  if (data === null || data === undefined) return true;
  if (typeof data !== 'object') return true;
  if (Array.isArray(data)) return data.length === 0;
  return Object.keys(data).length === 0;
}

/** Pede ao navegador para não apagar o IndexedDB sob pressão de espaço. Uma vez só. */
function pedirArmazenamentoPersistente(): void {
  if (pediuPersistencia) return;
  pediuPersistencia = true;
  try {
    const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
    if (storage && typeof storage.persist === 'function') {
      storage.persist().catch(() => {});
    }
  } catch {
    /* sem suporte: segue */
  }
}

/** `QuotaExceededError` do IndexedDB (direto, embrulhado pelo Dexie ou em `inner`). */
export function ehFaltaDeEspaco(err: unknown): boolean {
  let atual: unknown = err;
  for (let i = 0; i < 4 && atual && typeof atual === 'object'; i++) {
    const e = atual as { name?: unknown; inner?: unknown; cause?: unknown };
    if (e.name === 'QuotaExceededError') return true;
    atual = e.inner ?? e.cause;
  }
  return false;
}

async function baixarEGravar(alvo: AlvoPacote, escopo: Escopo): Promise<ResultadoAtualizacao> {
  try {
    if (!(await temInternetDeVerdade())) return { ok: false, motivo: 'sem-internet' };
    if (!(await garantirSessaoPronta())) return { ok: false, motivo: 'sem-sessao' };

    // A sessão do supabase-js precisa ser do MESMO usuário do escopo: senão o
    // servidor montaria o pacote de outra pessoa (e `gravarPacote` recusaria).
    const { data: sessao } = await supabase.auth.getSession();
    if (!sessao.session || sessao.session.user.id !== alvo.userId) {
      return { ok: false, motivo: 'sem-sessao' };
    }

    // O signal de quem chama tem prioridade sobre o timeout padrão de 20 s do cliente.
    const resposta: { data: unknown; error: { message?: string; hint?: string | null } | null } = await supabase
      .rpc('pacote_de_campo', { p_farm_id: alvo.farmId })
      .abortSignal(AbortSignal.timeout(TIMEOUT_RPC_PACOTE_MS));

    if (resposta.error) {
      // A RPC levanta P0001 com o código em `hint`: NAO_AUTENTICADO (sem
      // sessão) ou PERMISSAO_NEGADA (perfil de outra fazenda ou sem fazenda).
      if (resposta.error.hint === 'NAO_AUTENTICADO') {
        return { ok: false, motivo: 'sem-sessao', erro: mensagemDe(resposta.error) };
      }
      return { ok: false, motivo: 'erro', erro: mensagemDe(resposta.error) };
    }
    if (pacoteVazio(resposta.data)) return { ok: false, motivo: 'erro', erro: 'Pacote de campo vazio' };

    // Valida e troca tudo numa transação: se falhar, os dados antigos ficam.
    const meta = await gravarPacote(resposta.data, alvo, { origem: 'servidor' });
    console.info('[pacoteDeCampo] Pacote aceito', {
      geradoEm: meta.geradoNoServidorEm,
      papel: meta.perfil.role,
      retiros: meta.perfil.retiro_ids.length,
      contagens: meta.contagens,
    });

    try {
      window.dispatchEvent(
        new CustomEvent<DetalheEventoPacote>(EVENTO_PACOTE_ATUALIZADO, { detail: { escopo, meta } }),
      );
    } catch {
      /* sem window (teste/worker): segue */
    }
    pedirArmazenamentoPersistente();
    return { ok: true, meta };
  } catch (err) {
    if (err instanceof PacoteSuspeitoError) {
      console.warn('[pacoteDeCampo] Pacote vazio recusado; dados antigos mantidos:', err.message);
      return { ok: false, motivo: 'pacote-suspeito', erro: MENSAGEM_PACOTE_VAZIO };
    }
    console.warn('[pacoteDeCampo] Falha ao atualizar o pacote de campo:', err);
    if (ehFaltaDeEspaco(err)) return { ok: false, motivo: 'sem-espaco', erro: mensagemDe(err) };
    return { ok: false, motivo: 'erro', erro: mensagemDe(err) };
  }
}

function executar(alvo: AlvoPacote, escopo: Escopo): Promise<ResultadoAtualizacao> {
  definirEstado(escopo, { atualizando: true });
  const execucao = baixarEGravar(alvo, escopo).then((resultado) => {
    emAndamento.delete(escopo);
    definirEstado(escopo, { atualizando: emAndamento.has(escopo), ultimoResultado: resultado });
    return resultado;
  });
  emAndamento.set(escopo, execucao);
  return execucao;
}

/**
 * Baixa o pacote de campo e troca os dados do escopo. Nunca rejeita.
 *
 * - Só uma execução por escopo: a chamada simultânea recebe a mesma promessa.
 * - `forcar`: se já há uma rodando, roda outra DEPOIS dela (ex.: as filas
 *   acabaram de sincronizar e o pacote em andamento pode ter sido montado
 *   antes disso). Várias chamadas forçadas compartilham a mesma fila.
 */
export function atualizarPacoteDeCampo(
  alvo: AlvoPacote,
  opcoes: { forcar?: boolean } = {},
): Promise<ResultadoAtualizacao> {
  let escopo: Escopo;
  try {
    escopo = escopoDe(alvo.farmId, alvo.userId);
  } catch (err) {
    return Promise.resolve({ ok: false, motivo: 'erro', erro: mensagemDe(err) });
  }

  const atual = emAndamento.get(escopo);
  if (!atual) return executar(alvo, escopo);
  if (!opcoes.forcar) return atual;

  const naFila = enfileirada.get(escopo);
  if (naFila) return naFila;
  const proxima = atual.then(() => {
    enfileirada.delete(escopo);
    // Outra chamada pode ter começado nesse meio-tempo: aproveita ela.
    return emAndamento.get(escopo) ?? executar(alvo, escopo);
  });
  enfileirada.set(escopo, proxima);
  return proxima;
}

/**
 * O pacote precisa ser baixado de novo? Sim se não há pacote, se ele veio do
 * cache antigo (migração, parcial) ou se tem mais que `idadeMaximaMs`.
 */
export function pacotePrecisaAtualizar(
  meta: MetaEscopo | undefined,
  agora: number = Date.now(),
  idadeMaximaMs: number = IDADE_MAXIMA_AO_VOLTAR_MS,
): boolean {
  if (!meta) return true;
  if (meta.origem === 'cache-antigo') return true;
  return agora - meta.ultimoPacoteEm > idadeMaximaMs;
}

// ─── Gatilhos automáticos ────────────────────────────────────────────────────


/** `visivel` e `sessao` só baixam se o pacote precisar (`pacotePrecisaAtualizar`). */
type MotivoGatilho = 'online' | 'visivel' | 'sincronizou' | 'sessao';

/**
 * Liga os gatilhos de atualização para o usuário/fazenda logados. Devolve a
 * função que desliga tudo (chamar ao trocar de perfil ou sair).
 *
 * `alvo.perfil` (opcional) ajuda a migração do cache antigo quando o
 * `profile_<id>` não está no cache.
 */
export function iniciarAtualizacaoAutomatica(alvo: AlvoPacote & { perfil?: PerfilDoPacote }): () => void {
  let ativo = true;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let incondicional = false;
  let forcar = false;

  let escopo: Escopo;
  try {
    escopo = escopoDe(alvo.farmId, alvo.userId);
  } catch {
    return () => {};
  }
  const alvoPacote: AlvoPacote = { farmId: alvo.farmId, userId: alvo.userId };

  const disparar = async () => {
    timer = null;
    const deveForcar = forcar;
    const soSePrecisar = !incondicional;
    forcar = false;
    incondicional = false;
    if (!ativo) return;
    if (soSePrecisar) {
      const meta = await lerMeta(escopo).catch(() => undefined);
      if (!ativo || !pacotePrecisaAtualizar(meta)) return;
    }
    await atualizarPacoteDeCampo(alvoPacote, { forcar: deveForcar });
  };

  const agendar = (motivo: MotivoGatilho) => {
    if (!ativo) return;
    if (motivo === 'online' || motivo === 'sincronizou') incondicional = true;
    if (motivo === 'sincronizou') forcar = true;
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      void disparar();
    }, DEBOUNCE_GATILHOS_MS);
  };

  const aoFicarOnline = () => agendar('online');
  const aoSincronizar = () => agendar('sincronizou');
  const aoFicarComSessao = () => agendar('sessao');
  const aoMudarVisibilidade = () => {
    if (document.visibilityState === 'visible') agendar('visivel');
  };

  window.addEventListener('online', aoFicarOnline);
  window.addEventListener('app:data-synced', aoSincronizar);
  window.addEventListener(EVENTO_SESSAO_PRONTA, aoFicarComSessao);
  document.addEventListener('visibilitychange', aoMudarVisibilidade);

  // Migra o cache antigo ANTES do primeiro download (a migração só grava se o
  // escopo ainda não tem pacote) e baixa logo em seguida.
  void migrarCacheAntigo(alvo)
    .catch((err) => console.warn('[pacoteDeCampo] Falha ao migrar o cache antigo:', err))
    .then(() => {
      if (ativo) return atualizarPacoteDeCampo(alvoPacote);
      return undefined;
    });

  return () => {
    ativo = false;
    if (timer !== null) clearTimeout(timer);
    timer = null;
    window.removeEventListener('online', aoFicarOnline);
    window.removeEventListener('app:data-synced', aoSincronizar);
    window.removeEventListener(EVENTO_SESSAO_PRONTA, aoFicarComSessao);
    document.removeEventListener('visibilitychange', aoMudarVisibilidade);
  };
}

/** Só para testes: zera o estado do módulo. */
export function _reiniciarPacoteDeCampoParaTeste(): void {
  emAndamento.clear();
  enfileirada.clear();
  estados.clear();
  pediuPersistencia = false;
}
