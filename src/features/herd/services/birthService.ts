import { supabase } from '@/lib/supabase';
import { lerTabela, type Escopo } from '@/lib/bancoLocal';
import { descartar, enfileirar, listarPendencias } from '@/lib/outbox';
import type { PayloadNascimento, PayloadNascimentoReverter } from '@/lib/outbox/executores/rebanho';
import { agregarNascimentosPorRaca, type ItemNascimentoPorRaca } from '../utils/lotesLocais';
import type { BirthInput, BirthRecord, BirthDetail, RespostaRpcNascimento } from '@/types';

export const MENSAGEM_REVERSAO_LOTE_ARQUIVADO =
  'O lote deste nascimento está arquivado. Reverta quando tiver conexão.';
export const MENSAGEM_REVERSAO_QUANTIDADE_INSUFICIENTE =
  'O lote não tem animais suficientes para desfazer este nascimento (a contagem ficaria negativa). Reverta quando tiver conexão.';
export const MENSAGEM_REVERSAO_SEM_REGISTRO_LOCAL =
  'Precisa de conexão para reverter um nascimento que não está neste aparelho.';

/** Nascimento ainda na outbox (o id do item é a chave de idempotência). */
export interface NascimentoPendente {
  id: string;
  payload: PayloadNascimento;
  /** Epoch ms do lançamento. */
  criadoEm: number;
  /** Estado do item na outbox (`falhou` = o servidor recusou; as cabeças já saíram do lote). */
  estado?: string;
}

/** Recusa de regra vinda do banco (dado inválido, sem permissão, lote arquivado…). */
export class NascimentoRecusadoError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'NascimentoRecusadoError';
    this.code = code;
  }
}

/**
 * Reverte um nascimento pela RPC `reverter_nascimento` (só admin): subtrai do
 * lote e apaga o registro. Recusa (lote arquivado, animais insuficientes…)
 * vira NascimentoRecusadoError com a mensagem do banco.
 */
async function reverterNoServidor(birthId: string): Promise<RespostaRpcNascimento> {
  const { data, error } = await supabase.rpc('reverter_nascimento', { p_birth_id: birthId });
  if (error) throw error;

  const resposta = data as RespostaRpcNascimento | null;
  if (!resposta) throw new Error('Resposta vazia ao reverter o nascimento.');
  if (!resposta.success) {
    throw new NascimentoRecusadoError(resposta.code || 'ERRO', resposta.message || 'Nascimento não revertido.');
  }
  return resposta;
}

/** Converte um nascimento ainda na outbox em registro para exibição imediata na UI. */
export function pendingBirthToRecord(pendente: NascimentoPendente): BirthRecord {
  const { id, payload } = pendente;
  const totalQuantity = payload.input.details.reduce((s, d) => s + d.quantity, 0);
  const details: BirthDetail[] = payload.input.details.map((d, i) => ({
    id: `${id}-${i}`,
    birth_id: id,
    breed_id: d.breed_id,
    sex: d.sex,
    quantity: d.quantity,
  }));
  return {
    id,
    farm_id: payload.farm_id,
    pasture_id: payload.input.pasture_id,
    lot_id: typeof payload.lote_previsto_id === 'string' ? payload.lote_previsto_id : null,
    birth_date: payload.input.birth_date,
    quantity: totalQuantity,
    details,
    notes: payload.input.notes || null,
    registered_by: payload.registered_by,
    registered_by_name: payload.registered_by_name,
    created_at: new Date(pendente.criadoEm).toISOString(),
  };
}

/** Nascimentos da fazenda que ainda não subiram (inclusive os com problema). */
export async function nascimentosPendentes(farmId?: string): Promise<NascimentoPendente[]> {
  const itens = await listarPendencias();
  return itens
    .filter((i) => i.tipo === 'nascimento')
    .map((i) => ({ id: i.id, payload: i.payload as PayloadNascimento, criadoEm: i.criadoEm, estado: i.estado }))
    .filter((n) => !farmId || n.payload.farm_id === farmId);
}

/**
 * FONTE ÚNICA: "esta reversão de nascimento ainda está em andamento?" — o item
 * `nascimento_reverter` esconde o nascimento e
 * liga a marca "Reversão pendente" no lote enquanto isto for verdadeiro.
 * Hoje: tipo certo e estado diferente de `falhou` (o efeito foi desfeito, o
 * nascimento volta a contar). Esta função decide o ESCONDER do nascimento e a
 * MARCA do lote. O DESCONTO das cabeças segue o filtro genérico do processador
 * (`efeitosPendentes`/`reaplicarEfeitosPendentes`: `estado !== 'falhou'` para todo
 * item). Quem mudar a regra (ex.: item bloqueado por raiz falha, #36) deve mudar
 * os dois lados juntos; este arquivo é o lugar para a marca e o esconder.
 */
export function reversaoDeNascimentoEmAndamento(item: { tipo: string; estado: string }): boolean {
  return item.tipo === 'nascimento_reverter' && item.estado !== 'falhou';
}

/** ids de nascimentos com reversão ainda não enviada. */
export async function reversoesDeNascimentoPendentes(): Promise<Set<string>> {
  const itens = await listarPendencias();
  return new Set(
    itens
      .filter(reversaoDeNascimentoEmAndamento)
      .map((i) => (i.payload as PayloadNascimentoReverter).birth_id),
  );
}

/**
 * ids dos lotes com reversão de nascimento em andamento (marca "Reversão
 * pendente" na linha do lote). Item antigo, sem `lot_id`, não conta.
 */
export async function lotesComReversaoDeNascimentoPendente(): Promise<Set<string>> {
  const itens = await listarPendencias();
  const ids = itens
    .filter(reversaoDeNascimentoEmAndamento)
    .map((i) => (i.payload as PayloadNascimentoReverter).lot_id)
    .filter((id): id is string => typeof id === 'string' && id.length > 0);
  return new Set(ids);
}

function estaOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

export type LotBirthBreakdownItem = ItemNascimentoPorRaca;

/**
 * Agrega os nascimentos de um lote por raça + sexo (ex: "15 Fêmeas Angus"),
 * lendo do banco local: os nascimentos do pacote de campo (com `details`) e as
 * raças. Funciona offline sem o lote ter sido aberto antes. O pacote traz os
 * nascimentos dos últimos 365 dias.
 */
async function getLotBirthBreakdown(escopo: Escopo | null, lotId: string): Promise<LotBirthBreakdownItem[]> {
  if (!escopo || !lotId) return [];
  const [nascimentos, racas] = await Promise.all([lerTabela('nascimentos', escopo), lerTabela('breeds', escopo)]);
  const detalhes = nascimentos
    .filter((n) => n.lot_id === lotId)
    .flatMap((n) => (Array.isArray(n.details) ? n.details : []));
  return agregarNascimentosPorRaca(detalhes, racas);
}

export interface DadosNascimentosDoLote {
  breakdown: LotBirthBreakdownItem[];
  /** Data (AAAA-MM-DD) do nascimento mais antigo do lote no pacote; null sem nascimentos. */
  primeiroNascimento: string | null;
  /** Nascimento mais antigo de cada grupo raça+sexo (chave `breed_id:sex`), AAAA-MM-DD. */
  primeiroNascimentoPorGrupo: Record<string, string>;
}

/** O que ainda está na outbox e muda a composição do lote (visão otimista). */
export interface ExtrasDaOutboxParaComposicao {
  /** Nascimentos lançados e ainda não enviados. */
  pendentes: readonly NascimentoPendente[];
  /** ids de nascimentos com reversão pendente (saem da composição, como saem das cabeças do lote). */
  revertidos: ReadonlySet<string>;
}

/** Nascimento (do banco local ou da outbox) no formato que a composição usa. */
type NascimentoDaComposicao = { id: string; birth_date?: string | null; details?: ReadonlyArray<{ breed_id: string; sex: 'macho' | 'femea'; quantity: number }> };

/**
 * Como `getLotBirthBreakdown`, mais a data do nascimento mais antigo (para validar mortes fora da janela).
 * Com `extras`, compõe pela visão otimista: soma os nascimentos pendentes do lote (que não falharam e ainda
 * não chegaram no pacote) e tira os com reversão pendente.
 */
async function getLotBirthData(
  escopo: Escopo | null,
  lotId: string,
  extras?: ExtrasDaOutboxParaComposicao,
): Promise<DadosNascimentosDoLote> {
  if (!escopo || !lotId) return { breakdown: [], primeiroNascimento: null, primeiroNascimentoPorGrupo: {} };
  const [nascimentos, racas] = await Promise.all([lerTabela('nascimentos', escopo), lerTabela('breeds', escopo)]);
  const revertidos = extras?.revertidos ?? new Set<string>();
  const chaveDe = (n: unknown) => (n as { idempotency_key?: string | null }).idempotency_key ?? null;
  const foiRevertido = (n: { id: string }) => revertidos.has(n.id) || (chaveDe(n) !== null && revertidos.has(chaveDe(n)!));
  const doBanco: NascimentoDaComposicao[] = nascimentos.filter((n) => n.lot_id === lotId && !foiRevertido(n));
  // O id do nascimento é gerado no servidor; o vínculo com o item da outbox é a idempotency_key
  // (que o pacote traz via to_jsonb(t.*)). Aceita os dois para não contar em dobro.
  const idsDoBanco = new Set<string>();
  for (const n of nascimentos) {
    // Qualquer lote: o servidor pode ter alocado o nascimento em outro lote que o previsto
    idsDoBanco.add(n.id);
    const chave = chaveDe(n);
    if (chave) idsDoBanco.add(chave);
  }
  const pendentes: NascimentoDaComposicao[] = (extras?.pendentes ?? [])
    .filter((p) => p.estado !== 'falhou' && p.payload.lote_previsto_id === lotId && !revertidos.has(p.id) && !idsDoBanco.has(p.id))
    .map((p) => ({ id: p.id, birth_date: p.payload.input.birth_date, details: p.payload.input.details }));
  const doLote = [...doBanco, ...pendentes];
  const detalhes = doLote.flatMap((n) => (Array.isArray(n.details) ? n.details : []));
  const datas = doLote
    .filter((n) => Array.isArray(n.details) && n.details.length > 0 && n.birth_date)
    .map((n) => String(n.birth_date).slice(0, 10))
    .sort();
  const primeiroNascimentoPorGrupo: Record<string, string> = {};
  for (const n of doLote) {
    if (!n.birth_date || !Array.isArray(n.details)) continue;
    const data = String(n.birth_date).slice(0, 10);
    for (const d of n.details) {
      if (!d.breed_id || !d.sex || !(Number(d.quantity) > 0)) continue;
      const chave = `${d.breed_id}:${d.sex}`;
      if (!primeiroNascimentoPorGrupo[chave] || data < primeiroNascimentoPorGrupo[chave]) {
        primeiroNascimentoPorGrupo[chave] = data;
      }
    }
  }
  return { breakdown: agregarNascimentosPorRaca(detalhes, racas), primeiroNascimento: datas[0] ?? null, primeiroNascimentoPorGrupo };
}

export interface ResultadoRegistroNascimento {
  /** id do item na outbox (é a chave de idempotência do nascimento). */
  id: string;
  /** true quando foi salvo sem conexão. */
  offline: boolean;
}

export interface OpcoesRegistroNascimento {
  /**
   * Lote ativo do pasto agora (visão otimista): `string` = soma nele; `null` =
   * pasto vazio; ausente = desconhecido. Só para o efeito local e a ordem de
   * envio; o servidor decide de novo ao receber.
   */
  lotePrevistoId?: string | null;
  pastoNome?: string;
}

export const birthService = {
  /**
   * Registra um nascimento: grava na outbox (`nascimento`) com a chave de
   * idempotência do formulário (ou gerada aqui, uma vez) como id do item. O
   * executor chama `registrar_nascimento`; reenvio volta IDEMPOTENT e nada é
   * somado de novo. Recusa do banco aparece em "Pendências com problema".
   * Só rejeita se não conseguiu salvar (`ErroOutboxCheia`, `ErroSemEspaco`).
   */
  async register(
    farmId: string,
    profile: { id: string; full_name: string },
    input: BirthInput,
    opcoes: OpcoesRegistroNascimento = {},
  ): Promise<ResultadoRegistroNascimento> {
    const idempotencyKey = input.idempotency_key || crypto.randomUUID();
    const payload: PayloadNascimento = {
      farm_id: farmId,
      input: { ...input, idempotency_key: idempotencyKey },
      registered_by: profile.id,
      registered_by_name: profile.full_name,
      pasto_nome: opcoes.pastoNome,
    };
    if (opcoes.lotePrevistoId !== undefined) payload.lote_previsto_id = opcoes.lotePrevistoId;
    await enfileirar('nascimento', payload, { id: idempotencyKey, usuarioId: profile.id, farmId });
    return { id: idempotencyKey, offline: !estaOnline() };
  },

  /**
   * Reverte um nascimento (só admin).
   * Nascimento ainda na outbox: é descartado antes de subir. Sem conexão: a
   * reversão vai para a outbox (`nascimento_reverter`). Online: RPC
   * `reverter_nascimento` direto (o admin vê a recusa na hora).
   */
  async revert(
    farmId: string,
    id: string,
    escopo: Escopo | null = null,
    usuarioId?: string,
  ): Promise<{ offline: boolean; cancelado: boolean }> {
    const pendente = (await listarPendencias()).find((i) => i.tipo === 'nascimento' && i.id === id);
    if (pendente) {
      await descartar(pendente.id);
      return { offline: true, cancelado: true };
    }

    if (!estaOnline()) {
      // O lote e as cabeças vêm do banco local: sem eles não há como mostrar o efeito.
      const local = escopo ? (await lerTabela('nascimentos', escopo)).find((n) => n.id === id) : undefined;
      if (!local) throw new Error(MENSAGEM_REVERSAO_SEM_REGISTRO_LOCAL);
      const quantity = (Array.isArray(local.details) ? local.details : []).reduce(
        (s, d) => s + (Number(d.quantity) || 0),
        0,
      ) || Number(local.quantity) || 0;
      const [lotes, pastos] = await Promise.all([lerTabela('lots', escopo!), lerTabela('pastures', escopo!)]);
      const loteDoNascimento = lotes.find((l) => l.id === local.lot_id);
      if (loteDoNascimento?.arquivado_em) throw new Error(MENSAGEM_REVERSAO_LOTE_ARQUIVADO);
      if (loteDoNascimento && (Number(loteDoNascimento.animal_count) || 0) - quantity < 0) {
        throw new Error(MENSAGEM_REVERSAO_QUANTIDADE_INSUFICIENTE);
      }
      const payload: PayloadNascimentoReverter = {
        birth_id: id,
        farm_id: farmId,
        lot_id: local.lot_id ?? null,
        quantity,
        lote_nome: lotes.find((l) => l.id === local.lot_id)?.name,
        pasto_nome: pastos.find((p) => p.id === local.pasture_id)?.name,
      };
      await enfileirar('nascimento_reverter', payload, { farmId, usuarioId });
      return { offline: true, cancelado: false };
    }
    await reverterNoServidor(id);
    return { offline: false, cancelado: false };
  },

  /**
   * Retorna o detalhamento de nascimentos do lote agregado por raça + sexo
   * (lido do banco local do escopo).
   */
  async getLotBirthBreakdown(escopo: Escopo | null, lotId: string): Promise<LotBirthBreakdownItem[]> {
    return getLotBirthBreakdown(escopo, lotId);
  },

  async getLotBirthData(escopo: Escopo | null, lotId: string, extras?: ExtrasDaOutboxParaComposicao): Promise<DadosNascimentosDoLote> {
    return getLotBirthData(escopo, lotId, extras);
  },
};
