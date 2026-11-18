/**
 * Executores da outbox para o Modo Campo (abastecimento) e para a transferência.
 *
 * Cada executor envia UMA operação de forma idempotente:
 * - abastecimento: insert em `distributions` com o id do item (gerado no
 *   cliente) como PK. 23505 (já existe) = já enviado = sucesso.
 * - transferência: RPC `executar_transferencia` com `p_transferencia_id` = id
 *   do item. `TRANSFERENCIA_JA_PROCESSADA` = sucesso.
 *
 * Importa erros e tipos direto dos arquivos do contrato (e não de
 * `@/lib/outbox`) para que os testes dos fluxos possam simular a API pública
 * sem trocar as classes de erro.
 */
import { supabase } from '@/lib/supabase';
import { dataLocalISO } from '@/features/field/lib/rotaCampo';
import {
  isJaProcessada,
  mensagemPadrao,
  montarParametrosExecucao,
  statusDoResultado,
  type RespostaExecutarTransferencia,
  type StatusResultadoTransferencia,
} from '@/features/transfers/lib/executarTransferenciaRpc';
import type { Transferencia } from '@/types';
import { ErroPermanente, ErroSemSessao, ErroTemporario } from '../erros';
import { exigirIdDeServidor } from '../idLocal';
import type { EfeitoOtimista, Executor } from '../tipos';

// ─── Payloads ──────────────────────────────────────────────────────────────

/** Abastecimento do Modo Campo (linha de `distributions`, sem o id: o id é o do item). */
export interface PayloadAbastecimento {
  lot_id: string;
  reservoir_id?: string | null;
  amount_delivered_kg: number;
  /** ISO. */
  delivery_date: string;
  cocho_quality: string;
  has_reservoir?: boolean;
  reservoir_bags_before?: number | null;
  reservoir_bags_added?: number | null;
  cocho_bags_added: number;
  notes?: string | null;
  had_salt?: boolean;
  has_cocho?: boolean;
  latitude?: number | null;
  longitude?: number | null;
  /**
   * Quem fez a entrega, gravado NO MOMENTO do registro (o aparelho pode trocar
   * de usuário antes de ter sinal).
   */
  delivered_by?: string | null;
  /** Só para log/diagnóstico; não vai para `distributions`. */
  farm_id?: string | null;
  /** Só no app (efeito otimista e descrição). Itens antigos não têm. */
  pasture_id?: string | null;
  pasto_nome?: string | null;
  lote_nome?: string | null;
}

/** Transferência: o próprio registro de `transferencias`. `id` = id do item. */
export type PayloadTransferencia = Transferencia;

// ─── Funções puras ─────────────────────────────────────────────────────────

/** Mesmas regras do antigo `DistributionSync.validate`. `null` = válido. */
export function validarAbastecimento(p: Partial<PayloadAbastecimento> | null | undefined): string | null {
  if (!p) return 'Abastecimento sem dados.';
  if (!p.lot_id) return 'O lote é obrigatório.';
  if (typeof p.amount_delivered_kg !== 'number' || !(p.amount_delivered_kg > 0)) {
    return 'A quantidade entregue deve ser positiva.';
  }
  if (p.amount_delivered_kg > 50000) return 'A quantidade excede o limite máximo (50.000 kg).';
  if (!p.delivery_date || Number.isNaN(new Date(p.delivery_date).getTime())) {
    return 'A data de entrega é obrigatória.';
  }
  if (!p.cocho_quality) return 'A qualidade do cocho é obrigatória.';
  if (
    p.has_reservoir &&
    (p.reservoir_bags_before === undefined ||
      p.reservoir_bags_before === null ||
      p.reservoir_bags_added === undefined ||
      p.reservoir_bags_added === null ||
      p.reservoir_bags_before < 0 ||
      p.reservoir_bags_added < 0)
  ) {
    return 'As quantidades do reservatório são obrigatórias quando há reservatório.';
  }
  if (typeof p.cocho_bags_added !== 'number' || Number.isNaN(p.cocho_bags_added) || p.cocho_bags_added < 0) {
    return 'A quantidade no cocho é obrigatória e não pode ser negativa.';
  }
  return null;
}

/** Validação da transferência editada na tela "Corrigir". `null` = válida. */
export function validarTransferencia(t: Partial<PayloadTransferencia> | null | undefined): string | null {
  if (!t) return 'Transferência sem dados.';
  if (!t.pasture_origem_id) return 'O pasto de origem é obrigatório.';
  const total = t.quantidade_total;
  if (typeof total !== 'number' || !Number.isInteger(total) || total <= 0) {
    return 'A quantidade deve ser um número inteiro maior que zero.';
  }
  const destinos = t.destinos ?? [];
  if (destinos.length === 0) {
    if (!t.retiro_destino_id) return 'Informe pelo menos um pasto de destino.';
    return null;
  }
  if (destinos.some((d) => !d.pasture_destino_id)) return 'Há um destino sem pasto.';
  if (destinos.some((d) => d.pasture_destino_id === t.pasture_origem_id)) {
    return 'O pasto de destino não pode ser o mesmo da origem.';
  }
  if (destinos.some((d) => !Number.isInteger(d.quantidade) || d.quantidade <= 0)) {
    return 'Todos os destinos devem ter quantidade inteira maior que zero.';
  }
  const soma = destinos.reduce((s, d) => s + d.quantidade, 0);
  if (soma !== total) {
    return `A soma dos destinos (${soma}) é diferente da quantidade total (${total}).`;
  }
  return null;
}

function formatarNumero(n: number): string {
  return n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

function formatarDiaMes(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export function descreverAbastecimento(p: PayloadAbastecimento): string {
  const sacos = (p.cocho_bags_added ?? 0) + (p.has_reservoir ? p.reservoir_bags_added ?? 0 : 0);
  const partes = [
    `${formatarNumero(sacos)} ${sacos === 1 ? 'saco' : 'sacos'}`,
    `${formatarNumero(p.amount_delivered_kg ?? 0)} kg`,
  ];
  const onde = p.pasto_nome?.trim() || p.lote_nome?.trim();
  if (onde) partes.push(onde);
  const dia = formatarDiaMes(p.delivery_date);
  if (dia) partes.push(dia);
  return partes.join(' · ');
}

export function descreverTransferencia(t: PayloadTransferencia): string {
  const qtd = t.quantidade_total ?? 0;
  const origem = t.pasture_origem_nome?.trim() || 'origem';
  const destinos =
    t.retiro_destino_nome?.trim() ||
    (t.destinos ?? [])
      .map((d) => d.pasture_destino_nome)
      .filter(Boolean)
      .join(', ') ||
    'destino';
  return `${qtd} ${qtd === 1 ? 'animal' : 'animais'} · ${origem} → ${destinos}`;
}

export function efeitosAbastecimento(p: PayloadAbastecimento): EfeitoOtimista[] {
  if (!p.pasture_id || !p.delivery_date) return [];
  const data = new Date(p.delivery_date);
  if (Number.isNaN(data.getTime())) return [];
  return [{ tipo: 'pasto_abastecido', pastoId: p.pasture_id, data: dataLocalISO(data) }];
}

/**
 * Origem perde `quantidade_total`; cada destino com lote conhecido ganha a sua
 * parte. Destino vazio (o servidor cria ou move o lote) não tem lote conhecido
 * no aparelho, então fica sem efeito.
 */
export function efeitosTransferencia(t: PayloadTransferencia): EfeitoOtimista[] {
  const efeitos: EfeitoOtimista[] = [];
  const qtd = t.quantidade_total ?? 0;
  if (t.lote_origem_id && qtd > 0) {
    efeitos.push({ tipo: 'animais_lote', loteId: t.lote_origem_id, delta: -qtd });
  }
  for (const d of t.destinos ?? []) {
    if (d.lote_destino_id && d.quantidade > 0 && d.lote_destino_id !== t.lote_origem_id) {
      efeitos.push({ tipo: 'animais_lote', loteId: d.lote_destino_id, delta: d.quantidade });
    }
  }
  return efeitos;
}

// ─── Erros do Postgres/PostgREST ───────────────────────────────────────────

/** Recusas do banco que não mudam ao reenviar. */
const CODIGOS_PERMANENTES: Record<string, string> = {
  '42501': 'Sem permissão para gravar este registro. Confira se o usuário logado é quem fez o lançamento.',
  '23503': 'O registro aponta para um lote ou pasto que não existe mais.',
  '23502': 'Faltam dados obrigatórios no registro.',
  '23514': 'O banco recusou os valores do registro.',
  '22P02': 'O registro tem um valor em formato inválido.',
  '22007': 'O registro tem uma data em formato inválido.',
  '22003': 'O registro tem um número fora do limite.',
  PGRST204: 'O registro tem um campo que o servidor não conhece.',
};

interface ErroPostgrest {
  message?: string;
  code?: string;
  details?: string;
}

/**
 * Converte o erro do PostgREST: recusa definitiva vira `ErroPermanente`; o
 * resto volta como `Error` com `code`/`status` para o núcleo classificar
 * (sem rede, sem sessão, 5xx temporário…).
 */
function erroDoBanco(error: ErroPostgrest, status?: number): Error {
  const codigo = error.code || undefined;
  const mensagem = error.message || 'Erro no servidor';
  if (codigo === 'PGRST301' || codigo === 'PGRST302' || codigo === 'PGRST303' || status === 401) {
    return new ErroSemSessao(mensagem, codigo ?? 'NAO_AUTENTICADO');
  }
  if (codigo && CODIGOS_PERMANENTES[codigo]) {
    return new ErroPermanente(CODIGOS_PERMANENTES[codigo], codigo);
  }
  return Object.assign(new Error(mensagem), {
    code: codigo,
    status: typeof status === 'number' && status > 0 ? status : undefined,
  });
}

async function usuarioDaSessao(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user?.id) throw new ErroSemSessao();
  return session.user.id;
}

// ─── Resultado das transferências enviadas (para a tela do assistente) ─────

const resultadosTransferencia = new Map<string, StatusResultadoTransferencia>();

/**
 * Situação devolvida pelo servidor para uma transferência enviada NESTA aba
 * (concluída ou aguardando aprovação). `undefined` se não foi enviada aqui.
 */
export function resultadoDaTransferencia(id: string): StatusResultadoTransferencia | undefined {
  return resultadosTransferencia.get(id);
}

// ─── Executores ────────────────────────────────────────────────────────────

export const executorAbastecimento: Executor<PayloadAbastecimento> = {
  tipo: 'abastecimento',
  rotulo: 'Abastecimento',
  descrever: descreverAbastecimento,
  entidadesUsadas: (p) => (p.lot_id ? [p.lot_id] : []),
  efeitos: efeitosAbastecimento,
  validarCorrecao: validarAbastecimento,
  async executar(p, item) {
    exigirIdDeServidor(p.lot_id, 'um lote');
    const usuarioId = await usuarioDaSessao();
    const { error, status } = (await supabase.from('distributions').insert({
      id: item.id,
      lot_id: p.lot_id,
      reservoir_id: p.reservoir_id || null,
      amount_delivered_kg: p.amount_delivered_kg,
      delivery_date: p.delivery_date,
      // Itens antigos não têm delivered_by: o melhor possível é a sessão atual.
      delivered_by: p.delivered_by || item.usuarioId || usuarioId,
      cocho_quality: p.cocho_quality,
      has_reservoir: p.has_reservoir ?? false,
      reservoir_bags_before: p.reservoir_bags_before ?? null,
      reservoir_bags_added: p.reservoir_bags_added ?? null,
      cocho_bags_added: p.cocho_bags_added,
      notes: p.notes ?? null,
      had_salt: p.had_salt ?? false,
      has_cocho: p.has_cocho ?? true,
      latitude: p.latitude ?? null,
      longitude: p.longitude ?? null,
    })) as { error: ErroPostgrest | null; status?: number };

    if (!error) return;
    // Já existe uma linha com este id: o envio anterior chegou.
    if (error.code === '23505') return;
    throw erroDoBanco(error, status);
  },
};

export const executorTransferencia: Executor<PayloadTransferencia> = {
  tipo: 'transferencia',
  rotulo: 'Transferência',
  descrever: descreverTransferencia,
  // O lote de origem: se foi criado offline, a outbox espera ele subir antes.
  entidadesUsadas: (t) => (t.lote_origem_id ? [t.lote_origem_id] : []),
  efeitos: efeitosTransferencia,
  validarCorrecao: validarTransferencia,
  async executar(t, item) {
    exigirIdDeServidor(t.lote_origem_id, 'o lote de origem');
    for (const d of t.destinos ?? []) exigirIdDeServidor(d.lote_destino_id, 'o lote de destino');
    const usuarioId = await usuarioDaSessao();
    // `p_transferencia_id` é SEMPRE o id do item (chave de idempotência).
    const { data, error, status } = (await supabase.rpc(
      'executar_transferencia',
      montarParametrosExecucao({ ...t, id: item.id }, usuarioId),
    )) as { data: unknown; error: ErroPostgrest | null; status?: number };

    // 23505 aqui NÃO vira "já aplicado": a RPC captura a repetição do id e
    // responde `ja_processada`/TRANSFERENCIA_JA_PROCESSADA (tratado abaixo). Um
    // 23505 cru seria outra restrição (ex.: pasto de destino ocupado), conflito real.
    if (error) throw erroDoBanco(error, status);

    const resp = data as RespostaExecutarTransferencia | null;
    if (resp?.success || isJaProcessada(resp)) {
      resultadosTransferencia.set(item.id, statusDoResultado(resp!));
      return;
    }

    const codigo = resp?.code;
    const mensagem = resp?.message || mensagemPadrao(codigo);
    if (codigo === 'NAO_AUTENTICADO') throw new ErroSemSessao(mensagem, codigo);
    if (codigo === 'CONFLITO_TENTE_NOVAMENTE') throw new ErroTemporario(mensagem, codigo);
    if (codigo) throw new ErroPermanente(mensagem, codigo);
    // Sem código e sem sucesso: resposta inesperada, tenta de novo depois.
    throw new ErroTemporario(resp?.message || 'O servidor não confirmou a transferência.');
  },
};

export const executoresCampoETransferencia: Executor[] = [executorAbastecimento, executorTransferencia];
