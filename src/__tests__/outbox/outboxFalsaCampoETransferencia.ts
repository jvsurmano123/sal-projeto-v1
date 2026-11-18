/**
 * Outbox falsa, em memória, para os testes dos fluxos de abastecimento e
 * transferência. Implementa só o necessário da API pública de `@/lib/outbox`
 * e roda os EXECUTORES REAIS contra o supabase simulado, então os testes
 * continuam garantindo os parâmetros enviados, a idempotência e a
 * classificação dos erros.
 *
 * Uso:
 *   vi.mock('@/lib/outbox', async (importOriginal) => {
 *     const original = await importOriginal<typeof import('@/lib/outbox')>();
 *     const { outboxFalsa } = await import('./outbox/outboxFalsaCampoETransferencia');
 *     return { ...original, ...outboxFalsa.api };
 *   });
 */
import { ErroOutboxCheia, ErroPermanente, ErroSemSessao, ErroTemporario } from '@/lib/outbox/erros';
import type {
  ClasseDeErro,
  EfeitoOtimista,
  Executor,
  ItemOutbox,
  ItemOutboxVisivel,
  ResumoPendencias,
  TipoOperacao,
} from '@/lib/outbox/tipos';
import type { OpcoesEnfileirar } from '@/lib/outbox';
import { executoresCampoETransferencia } from '@/lib/outbox/executores/campoETransferencia';

function criarOutboxFalsa() {
  const itens = new Map<string, ItemOutbox>();
  const executores = new Map<string, Executor>();
  const ouvintes = new Set<(r: ResumoPendencias) => void>();
  let seq = 0;
  let limite = Infinity;
  let falharAoGravar: Error | null = null;

  function ordenados(): ItemOutbox[] {
    return [...itens.values()].sort((a, b) => a.seq - b.seq);
  }

  function resumo(): ResumoPendencias {
    const todos = ordenados();
    const comProblema = todos.filter((i) => i.estado === 'falhou').length;
    const aguardando = todos.length - comProblema;
    return {
      aguardando,
      comProblema,
      total: todos.length,
      bloqueados: 0,
      maisAntigoEm: todos.length ? Math.min(...todos.map((i) => i.criadoEm)) : undefined,
    };
  }

  function avisar() {
    const r = resumo();
    ouvintes.forEach((fn) => fn(r));
  }

  function registrarErro(item: ItemOutbox, err: unknown, classe: ClasseDeErro) {
    const e = err as { message?: string; codigo?: string; code?: string };
    item.erro = {
      classe,
      mensagem: e?.message || String(err),
      codigo: e?.codigo ?? e?.code,
      em: Date.now(),
    };
  }

  const api = {
    async enfileirar<P>(tipo: TipoOperacao, payload: P, opcoes: OpcoesEnfileirar = {}) {
      if (falharAoGravar) throw falharAoGravar;
      const executor = executores.get(tipo);
      if (!executor) throw new Error(`Tipo sem executor: ${tipo}`);
      const id = opcoes.id ?? crypto.randomUUID();
      const existente = itens.get(id);
      if (existente) return existente as ItemOutbox<P>;
      if (itens.size >= limite) throw new ErroOutboxCheia(limite);
      const item: ItemOutbox<P> = {
        id,
        seq: ++seq,
        tipo,
        payload,
        dependeDe: opcoes.dependeDe,
        estado: 'pendente',
        tentativas: 0,
        proximaTentativa: 0,
        criadoEm: Date.now(),
        usuarioId: opcoes.usuarioId,
        farmId: opcoes.farmId,
        usa: executor.entidadesUsadas?.(payload),
        cria: executor.entidadesCriadas?.(payload),
      };
      itens.set(id, item as ItemOutbox);
      avisar();
      return item;
    },

    async contarPendencias() {
      return resumo();
    },

    async listarPendencias(): Promise<ItemOutboxVisivel[]> {
      return ordenados().map((i) => {
        const ex = executores.get(i.tipo);
        return { ...i, rotulo: ex?.rotulo ?? i.tipo, descricao: ex?.descrever(i.payload) ?? '', editavel: !!ex?.validarCorrecao };
      });
    },

    async descartar(id: string) {
      const existia = itens.delete(id);
      avisar();
      return { descartados: existia ? [id] : [] };
    },

    async tentarDeNovo(id: string) {
      const item = itens.get(id);
      if (item) {
        item.estado = 'pendente';
        item.tentativas = 0;
        item.erro = undefined;
      }
      avisar();
    },

    assinarPendencias(fn: (r: ResumoPendencias) => void) {
      ouvintes.add(fn);
      return () => {
        ouvintes.delete(fn);
      };
    },

    /** FIFO estrito: um item em espera segura os seguintes; `falhou` não segura. */
    async processarAgora() {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      for (const item of ordenados()) {
        if (item.estado === 'falhou') continue;
        const executor = executores.get(item.tipo)!;
        item.estado = 'enviando';
        try {
          await executor.executar(item.payload, item, { tentativa: item.tentativas + 1 });
          itens.delete(item.id);
        } catch (err) {
          if (err instanceof ErroPermanente) {
            item.estado = 'falhou';
            registrarErro(item, err, 'permanente');
            continue;
          }
          item.estado = 'pendente';
          if (err instanceof ErroSemSessao) {
            registrarErro(item, err, 'sem-sessao');
          } else if (err instanceof ErroTemporario) {
            item.tentativas++;
            registrarErro(item, err, 'temporario');
          } else {
            registrarErro(item, err, 'sem-rede');
          }
          break;
        }
      }
      avisar();
    },

    async aplicarVisaoOtimista<L extends { id: string; animal_count?: number | null }>(lotes: L[]) {
      const deltas = new Map<string, number>();
      for (const item of ordenados()) {
        for (const ef of executores.get(item.tipo)?.efeitos?.(item.payload) ?? []) {
          if (ef.tipo === 'animais_lote') deltas.set(ef.loteId, (deltas.get(ef.loteId) ?? 0) + ef.delta);
        }
      }
      return lotes.map((l) =>
        deltas.has(l.id) ? { ...l, animal_count: (l.animal_count ?? 0) + deltas.get(l.id)! } : l,
      );
    },

    async efeitosPendentes(): Promise<Array<EfeitoOtimista & { itemId: string }>> {
      return ordenados().flatMap((i) =>
        (executores.get(i.tipo)?.efeitos?.(i.payload) ?? []).map((e) => ({ ...e, itemId: i.id })),
      );
    },

    registrarExecutores(lista: Executor[]) {
      lista.forEach((e) => executores.set(e.tipo, e));
    },
  };

  return {
    api,
    itens,
    /** Limpa tudo e registra os executores de campo e transferência. */
    resetar() {
      itens.clear();
      executores.clear();
      ouvintes.clear();
      seq = 0;
      limite = Infinity;
      falharAoGravar = null;
      api.registrarExecutores(executoresCampoETransferencia);
    },
    definirLimite(n: number) {
      limite = n;
    },
    /** Faz o próximo `enfileirar` falhar com este erro (ex.: `ErroSemEspaco`). */
    falharAoGravar(err: Error | null) {
      falharAoGravar = err;
    },
    lista: () => ordenados(),
  };
}

export const outboxFalsa = criarOutboxFalsa();
outboxFalsa.resetar();
