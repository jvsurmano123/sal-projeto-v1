/**
 * Outbox única de escrita offline — API PÚBLICA.
 *
 * Os fluxos (abastecimento, transferência, morte…) só usam o que está aqui.
 * As assinaturas abaixo são o contrato entre o núcleo, os executores e a UI.
 * A implementação está em `processador.ts` (fábrica `criarOutbox`); aqui fica
 * a instância única do app: tabelas `outbox`/`outbox_meta` do banco local
 * `sal-campo` + efeitos otimistas gravados no escopo de cada lançamento +
 * ambiente do navegador + trava `navigator.locks` + `BroadcastChannel('outbox')`.
 *
 * Modelo, estados e como adicionar executores/migradores: docs/outbox/README.md.
 */
import type {
  BancoLocalOtimista,
  BancoLocalPorEscopo,
  EfeitoOtimista,
  Executor,
  ItemOutbox,
  ItemOutboxVisivel,
  MigradorFilaAntiga,
  ResumoPendencias,
  TipoOperacao,
} from './tipos';
import { criarOutbox, type IdentidadeOutbox, type OpcoesEnfileirar, type Outbox } from './processador';
import { ArmazemDexiePreguicoso } from './armazemDexie';
import { bancoLocalPorEscopo, tabelasOutboxDe } from './bancoLocalSalCampo';
import { bancoLocal } from '@/lib/bancoLocal';
import { ambienteNavegador } from './ambiente';
import { criarTravaNavegador } from './trava';

export * from './tipos';
export * from './erros';
export { LIMITE_OUTBOX, AVISO_OUTBOX, MAX_TENTATIVAS_TEMPORARIO, EVENTO_DADOS_ENVIADOS } from './constantes';
export type { IdentidadeOutbox, OpcoesEnfileirar, Outbox } from './processador';

let instancia: Outbox | null = null;
/** Quem está logado agora. Começa vazio: a fila fica parada até haver login (#15). */
let identidadeAtual: IdentidadeOutbox | null = null;

/** A outbox do app (criada na primeira chamada; o banco só abre no primeiro uso). */
export function obterOutbox(): Outbox {
  if (!instancia) {
    instancia = criarOutbox({
      armazem: new ArmazemDexiePreguicoso(() => tabelasOutboxDe(bancoLocal())),
      bancoLocal: bancoLocalPorEscopo,
      ambiente: ambienteNavegador,
      trava: criarTravaNavegador('outbox'),
      canal: 'outbox',
      // Sempre escopada: sem identidade (ninguém logado) nada sobe nem aparece.
      identidade: () => identidadeAtual,
    });
  }
  return instancia;
}

/**
 * Grava a operação no aparelho (ANTES de qualquer envio), aplica o efeito
 * otimista e dispara o processamento. Só rejeita se não conseguiu salvar
 * (`ErroOutboxCheia`, `ErroSemEspaco`, tipo sem executor).
 */
export async function enfileirar<P>(
  tipo: TipoOperacao,
  payload: P,
  opcoes?: OpcoesEnfileirar,
): Promise<ItemOutbox<P>> {
  return obterOutbox().enfileirar(tipo, payload, opcoes);
}

/** Contagem para o contador global, "Pronto para o campo" e "pode atualizar" do PWA. */
export async function contarPendencias(): Promise<ResumoPendencias> {
  return obterOutbox().contarPendencias();
}

/** Itens não enviados, em ordem de `seq`, com rótulo, descrição e bloqueio. */
export async function listarPendencias(): Promise<ItemOutboxVisivel[]> {
  return obterOutbox().listarPendencias();
}

/** `falhou` → `pendente`, zera tentativas e dispara o envio. */
export async function tentarDeNovo(id: string): Promise<void> {
  return obterOutbox().tentarDeNovo(id);
}

/**
 * Troca o payload (validado por `Executor.validarCorrecao`) e volta para `pendente`.
 * Lança `ErroCorrecaoInvalida` se o tipo não é editável ou o payload não passou.
 */
export async function corrigir(id: string, payload: unknown): Promise<void> {
  return obterOutbox().corrigir(id, payload);
}

/**
 * Remove o item E os que dependem dele (direta ou indiretamente), desfazendo
 * os efeitos otimistas. A UI confirma antes. Devolve os ids removidos.
 */
export async function descartar(id: string): Promise<{ descartados: string[] }> {
  return obterOutbox().descartar(id);
}

/** JSON com todos os itens não enviados (para suporte / backup manual). */
export async function exportarPendencias(): Promise<string> {
  return obterOutbox().exportarPendencias();
}

/**
 * Avisa a cada mudança (inclusive de outra aba) e uma vez logo ao assinar.
 * Devolve a função para cancelar.
 */
export function assinarPendencias(fn: (resumo: ResumoPendencias) => void): () => void {
  return obterOutbox().assinarPendencias(fn);
}

/** Processa a fila agora (se houver internet, sessão e a trava entre abas). */
export async function processarAgora(): Promise<void> {
  return obterOutbox().processarAgora();
}

/**
 * Liga a outbox: recupera itens `enviando`, migra as filas antigas e instala os
 * disparos (`online`, `visibilitychange`, 60 s com app visível). Devolve `parar`.
 */
export function iniciarOutbox(): () => void {
  return obterOutbox().iniciar();
}

export function registrarExecutores(executores: Executor[]): void {
  obterOutbox().registrarExecutores(executores);
}

export function registrarMigradores(migradores: MigradorFilaAntiga[]): void {
  obterOutbox().registrarMigradores(migradores);
}

/**
 * Efeitos dos itens ainda não enviados, em ordem de `seq`. Itens `falhou` ficam
 * de fora (não contam cabeças nem bloqueiam pasto), salvo `incluirFalhos`.
 * `incluirBloqueados`: também os de itens parados por dependência que falhou (os
 * bloqueados ficam de fora por padrão, pois não são enviados até a raiz ser resolvida).
 */
export async function efeitosPendentes(opcoes?: {
  incluirFalhos?: boolean;
  incluirBloqueados?: boolean;
}): Promise<Array<EfeitoOtimista & { itemId: string }>> {
  return obterOutbox().efeitosPendentes(opcoes);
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
>(lotes: L[]): Promise<L[]> {
  return obterOutbox().aplicarVisaoOtimista(lotes);
}

/** Pastos com abastecimento ainda não enviado na data (yyyy-mm-dd). */
export async function pastosAbastecidosPendentes(data: string): Promise<Set<string>> {
  return obterOutbox().pastosAbastecidosPendentes(data);
}

/**
 * Troca o banco local onde os efeitos otimistas são GRAVADOS. O app já usa o
 * `sal-campo` por escopo (`bancoLocalPorEscopo`); `null` desliga (só a visão
 * calculada, `aplicarVisaoOtimista`, continua).
 */
export function definirBancoLocalOutbox(banco: BancoLocalOtimista | BancoLocalPorEscopo | null): void {
  obterOutbox().definirBancoLocal(banco);
}

/**
 * Quem está logado (o `App.tsx` atualiza a cada troca de perfil). A fila é
 * ESCOPADA por essa identidade (#15): só os itens do usuário/fazenda atuais são
 * enviados, listados, contados, descartados ou corrigidos; `null` = ninguém
 * logado = fila parada. Completa
 * fazenda e usuário dos lançamentos cujo fluxo não os passou, para o efeito
 * otimista cair no escopo certo do banco local.
 */
export function definirIdentidadeOutbox(identidade: IdentidadeOutbox | null): void {
  identidadeAtual = identidade;
  obterOutbox().definirIdentidade(() => identidadeAtual);
}

/** Lançamentos antigos sem dono (de versões anteriores): não sobem sozinhos. */
export async function contarItensSemDono(): Promise<number> {
  return obterOutbox().contarItensSemDono();
}

/** O usuário confirma que são dele: passam para a identidade atual e entram na fila. */
export async function adotarItensSemDono(): Promise<number> {
  return obterOutbox().adotarItensSemDono();
}

/**
 * Reaplica no banco local os efeitos dos itens não enviados (idempotente).
 * Com `banco` (preso a um escopo) e `itens` (os desse escopo), é o que o
 * pacote de campo chama dentro da sua transação (ver `ligar.ts`).
 */
export async function reaplicarEfeitosPendentes(
  banco?: BancoLocalOtimista | null,
  itens?: ItemOutbox[],
): Promise<void> {
  return obterOutbox().reaplicarEfeitosPendentes(banco, itens);
}
