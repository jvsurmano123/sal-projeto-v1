/**
 * Ajudantes para testar a outbox de verdade (`criarOutbox`) com os executores
 * REAIS e o Supabase simulado do `setup.ts`. Não é um arquivo de teste.
 */
import { vi } from 'vitest';
import { mockSupabase } from '../setup';
import { criarOutbox, type OpcoesOutbox, type Outbox } from '@/lib/outbox/processador';
import { ArmazemMemoria } from '@/lib/outbox/armazemMemoria';
import { criarTravaMemoria } from '@/lib/outbox/trava';
import type { AmbienteOutbox } from '@/lib/outbox/ambiente';
import type { Executor, ItemOutbox, MigradorFilaAntiga } from '@/lib/outbox/tipos';
import { executoresCampoETransferencia } from '@/lib/outbox/executores/campoETransferencia';
import { executoresRebanho } from '@/lib/outbox/executores/rebanho';
import { executoresSuplementosConfinamentoReposicao } from '@/lib/outbox/executores/suplementosConfinamentoReposicao';
import { migradoresCampoETransferencia } from '@/lib/outbox/migracao/campoETransferencia';
import { migradoresRebanho } from '@/lib/outbox/migracao/rebanho';
import { migradoresSuplementosConfinamentoReposicao } from '@/lib/outbox/migracao/suplementosConfinamentoReposicao';

export type AmbienteDeTeste = AmbienteOutbox & { internet: boolean; sessao: boolean };

export function criarAmbienteDeTeste(): AmbienteDeTeste {
  const amb: AmbienteDeTeste = {
    internet: true,
    sessao: true,
    temInternet: async () => amb.internet,
    sessaoPronta: async () => amb.sessao,
    agora: () => Date.now(),
  };
  return amb;
}

export interface Execucao {
  tipo: string;
  id: string;
}

/** Os executores do app, embrulhados só para contar cada envio. */
export function executoresReais(execucoes: Execucao[] = []): Executor[] {
  return [
    ...executoresCampoETransferencia,
    ...executoresRebanho,
    ...executoresSuplementosConfinamentoReposicao,
  ].map((ex) => ({
    ...ex,
    async executar(p: unknown, item: ItemOutbox, ctx: unknown) {
      execucoes.push({ tipo: ex.tipo, id: item.id });
      return (ex.executar as (p: unknown, i: ItemOutbox, c: unknown) => Promise<void>)(p, item, ctx);
    },
  }));
}

export function migradoresReais(): MigradorFilaAntiga[] {
  return [
    ...migradoresCampoETransferencia,
    ...migradoresRebanho,
    ...migradoresSuplementosConfinamentoReposicao,
  ];
}

/** Outbox de verdade em memória (ou no armazém passado), sem disparos automáticos. */
export function montarOutboxDeTeste(over: Partial<OpcoesOutbox> & { execucoes?: Execucao[] } = {}): {
  outbox: Outbox;
  ambiente: AmbienteDeTeste;
  execucoes: Execucao[];
} {
  const { execucoes = [], ...resto } = over;
  const ambiente = (resto.ambiente as AmbienteDeTeste | undefined) ?? criarAmbienteDeTeste();
  let n = 0;
  const outbox = criarOutbox({
    armazem: new ArmazemMemoria(),
    trava: criarTravaMemoria('outbox', new Set()),
    executores: executoresReais(execucoes),
    janela: new EventTarget(),
    documento: null,
    canal: null,
    aleatorio: () => 0,
    estimarEspaco: async () => undefined,
    gerarId: () => `item-${++n}`,
    ...resto,
    ambiente,
  });
  return { outbox, ambiente, execucoes };
}

export interface Escrita {
  alvo: string;
  op: string;
  chave?: string;
}

/**
 * Supabase simulado que aceita toda escrita e registra cada uma (tabela/RPC,
 * operação e a chave: id da linha ou chave de idempotência da RPC).
 * `falhar(alvo)` devolve um erro em vez de aceitar.
 */
/** Status HTTP que o PostgREST devolveria para o código do erro (RLS = 403, unique = 409). */
function statusDoErro(erro: { code?: string }): number {
  if (erro.code === '42501') return 403;
  if (erro.code === '23505') return 409;
  return 500;
}

export function simularSupabase(
  falhar: (alvo: string) => { message: string; code?: string } | null = () => null,
): Escrita[] {
  const escritas: Escrita[] = [];
  mockSupabase.auth.getSession.mockResolvedValue({ data: { session: { user: { id: 'test-user-id' } } } });
  mockSupabase.rpc.mockImplementation(async (nome: string, args: Record<string, unknown>) => {
    const chave =
      (args?.p_idempotency_key as string) ??
      (args?.p_transferencia_id as string) ??
      ((args?.p_dados as Record<string, unknown>)?.idempotency_key as string) ??
      (args?.p_lot_id as string) ??
      (args?.p_birth_id as string);
    const erro = falhar(nome);
    if (erro) return { data: null, error: erro, status: statusDoErro(erro) };
    escritas.push({ alvo: nome, op: 'rpc', chave });
    return { data: { success: true, code: 'OK', message: 'ok' }, error: null };
  });
  mockSupabase.from.mockImplementation((tabela: string) => ({
    insert: vi.fn(async (linha: { id?: string }) => {
      const erro = falhar(tabela);
      if (erro) return { error: erro, status: statusDoErro(erro) };
      escritas.push({ alvo: tabela, op: 'insert', chave: linha?.id });
      return { error: null, status: 201 };
    }),
    upsert: vi.fn(async (linha: Record<string, unknown>) => {
      const erro = falhar(tabela);
      if (erro) return { error: erro };
      escritas.push({
        alvo: tabela,
        op: 'upsert',
        chave: (linha.id as string) ?? `${linha.retiro_id}/${linha.year}/${linha.month}`,
      });
      return { error: null };
    }),
    update: () => ({
      eq: (_c: string, id: string) => ({
        select: async () => {
          escritas.push({ alvo: tabela, op: 'update', chave: id });
          return { data: [{ id }], error: null };
        },
      }),
    }),
    delete: () => ({
      eq: async (_c: string, id: string) => {
        escritas.push({ alvo: tabela, op: 'delete', chave: id });
        return { error: null };
      },
    }),
  }));
  return escritas;
}

/** Payload de abastecimento válido para o executor. */
export function abastecimento(lote: string, kg: number, data = '2026-11-15T07:00:00.000Z') {
  return {
    lot_id: lote,
    amount_delivered_kg: kg,
    delivery_date: data,
    cocho_quality: 'good' as const,
    has_reservoir: false,
    cocho_bags_added: 2,
    delivered_by: 'peao-1',
    farm_id: 'farm-1',
  };
}
