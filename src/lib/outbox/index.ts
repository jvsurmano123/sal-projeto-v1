/**
 * Outbox única de escrita offline — API PÚBLICA.
 *
 * Os fluxos (abastecimento, transferência, morte…) só usam o que está aqui.
 * As assinaturas abaixo são o contrato entre o núcleo, os executores e a UI;
 * o núcleo implementa os corpos (hoje são esboços).
 */
import type {
  EfeitoOtimista,
  Executor,
  ItemOutbox,
  ItemOutboxVisivel,
  MigradorFilaAntiga,
  ResumoPendencias,
  TipoOperacao,
} from './tipos';

export * from './tipos';
export * from './erros';

/** Limite duro de itens. Acima disso `enfileirar` lança `ErroOutboxCheia`. */
export const LIMITE_OUTBOX = 5000;
/** A partir daqui a UI avisa que há muito acumulado. */
export const AVISO_OUTBOX = 500;
/** Disparado em `window` quando algum item subiu (as telas re-buscam os dados). */
export const EVENTO_DADOS_ENVIADOS = 'app:data-synced';

export interface OpcoesEnfileirar {
  /** Chave de idempotência. Padrão: `crypto.randomUUID()`. Se já existir, devolve o item existente. */
  id?: string;
  /** Dependências explícitas (além das automáticas por `cria`/`usa`). */
  dependeDe?: string[];
  usuarioId?: string;
  farmId?: string;
}

function naoImplementado(): never {
  throw new Error('outbox: núcleo ainda não implementado');
}

/**
 * Grava a operação no aparelho (ANTES de qualquer envio), aplica o efeito
 * otimista e dispara o processamento. Só rejeita se não conseguiu salvar
 * (`ErroOutboxCheia`, `ErroSemEspaco`, tipo sem executor).
 */
export async function enfileirar<P>(
  _tipo: TipoOperacao,
  _payload: P,
  _opcoes?: OpcoesEnfileirar,
): Promise<ItemOutbox<P>> {
  naoImplementado();
}

/** Contagem para o contador global, "Pronto para o campo" e "pode atualizar" do PWA. */
export async function contarPendencias(): Promise<ResumoPendencias> {
  naoImplementado();
}

/** Itens não enviados, em ordem de `seq`, com rótulo, descrição e bloqueio. */
export async function listarPendencias(): Promise<ItemOutboxVisivel[]> {
  naoImplementado();
}

/** `falhou` → `pendente`, zera tentativas e dispara o envio. */
export async function tentarDeNovo(_id: string): Promise<void> {
  naoImplementado();
}

/** Troca o payload (validado por `Executor.validarCorrecao`) e volta para `pendente`. */
export async function corrigir(_id: string, _payload: unknown): Promise<void> {
  naoImplementado();
}

/**
 * Remove o item E os que dependem dele (direta ou indiretamente), desfazendo
 * os efeitos otimistas. A UI confirma antes. Devolve os ids removidos.
 */
export async function descartar(_id: string): Promise<{ descartados: string[] }> {
  naoImplementado();
}

/** JSON com todos os itens não enviados (para suporte / backup manual). */
export async function exportarPendencias(): Promise<string> {
  naoImplementado();
}

/** Avisa a cada mudança (inclusive de outra aba). Devolve a função para cancelar. */
export function assinarPendencias(_fn: (resumo: ResumoPendencias) => void): () => void {
  naoImplementado();
}

/** Processa a fila agora (se houver internet, sessão e a trava entre abas). */
export async function processarAgora(): Promise<void> {
  naoImplementado();
}

/**
 * Liga a outbox: recupera itens `enviando`, migra as filas antigas e instala os
 * disparos (`online`, `visibilitychange`, 60 s com app visível). Devolve `parar`.
 */
export function iniciarOutbox(): () => void {
  naoImplementado();
}

export function registrarExecutores(_executores: Executor[]): void {
  naoImplementado();
}

export function registrarMigradores(_migradores: MigradorFilaAntiga[]): void {
  naoImplementado();
}

/** Efeitos dos itens ainda não enviados (inclusive `falhou`), em ordem de `seq`. */
export async function efeitosPendentes(): Promise<Array<EfeitoOtimista & { itemId: string }>> {
  naoImplementado();
}

/**
 * Visão otimista de lotes para TELAS E VALIDAÇÕES (morte, transferência…):
 * soma em `animal_count` os deltas dos itens não enviados, marca
 * `_pendentes` com os ids desses itens, inclui lotes criados offline e
 * esconde lotes excluídos offline.
 *
 * Itens cujo id já está em `lote._pendentes` são ignorados (o efeito já foi
 * gravado na linha pelo banco local), então funciona antes e depois da
 * integração com o banco local sem contar duas vezes.
 */
export async function aplicarVisaoOtimista<
  L extends { id: string; animal_count?: number | null; _pendentes?: string[] },
>(_lotes: L[]): Promise<L[]> {
  naoImplementado();
}

/** Pastos com abastecimento ainda não enviado na data (yyyy-mm-dd). */
export async function pastosAbastecidosPendentes(_data: string): Promise<Set<string>> {
  naoImplementado();
}
