import { supabase } from '@/lib/supabase';
import { addToQueue, getQueue, processQueue, type QueuedOperation, type QueueResult } from '@/lib/offlineQueue';
import { idOuNulo } from '@/entities/lots/campos';

/** Dados de um lote novo (o insert pode levar a quantidade inicial). */
export interface LotInput {
  name: string;
  animal_count: number;
  pasture_id: string | null;
  supplement_id: string | null;
  /** `null` limpa o campo no banco */
  animal_category?: string | null;
  animal_sex?: string | null;
  average_weight_kg?: number | null;
  farm_id: string;
  breed_ids?: string[] | null;
}

/**
 * Dados de um update comum de lote. Nunca leva `animal_count`: a quantidade só
 * muda por RPC (transferência, morte, nascimento ou `ajustar_quantidade_lote`),
 * senão o update desfaz movimentos concorrentes (ou aplica um valor velho
 * quando sai da fila offline).
 */
export type LotUpdateInput = Partial<Omit<LotInput, 'farm_id' | 'animal_count'>>;

/** Marca, no payload da fila, que a operação é um update parcial (não um insert). */
const MODO_UPDATE = 'update';

/**
 * Marca, no insert pendente de um lote criado offline, que ele recebeu edições
 * depois de criado. Se o insert já tiver chegado ao servidor (reenvio), essas
 * edições são aplicadas com um update comum (sem `animal_count`).
 */
const EDITADO_APOS_CRIACAO = '_editado_apos_criacao';

/** Junta um update no insert pendente do lote (criado offline e ainda na fila). Devolve false se não houver. */
async function mesclarNoInsertPendente(farmId: string, lotId: string, sanitized: Record<string, unknown>): Promise<boolean> {
  const fila = await getQueue();
  const pendente = fila.find(
    (op) => op.entity === 'lot' && op.action === 'upsert' && op.payload.id === lotId && op.payload._modo !== MODO_UPDATE,
  );
  if (!pendente) return false;
  await addToQueue('lot', 'upsert', {
    ...pendente.payload,
    ...sanitized,
    id: lotId,
    farm_id: farmId,
    [EDITADO_APOS_CRIACAO]: true,
  });
  return true;
}

/** Tira do payload tudo que um update comum não pode mandar ao banco. */
export function sanitizarUpdateDeLote(dados: Record<string, unknown>): Record<string, unknown> {
  const limpo: Record<string, unknown> = { ...dados };
  delete limpo.animal_count;
  delete limpo.pastures;
  delete limpo.supplements;
  delete limpo.id;
  delete limpo.farm_id;
  delete limpo._modo;
  if ('pasture_id' in limpo) limpo.pasture_id = idOuNulo(limpo.pasture_id as string | null);
  if ('supplement_id' in limpo) limpo.supplement_id = idOuNulo(limpo.supplement_id as string | null);
  if (typeof limpo.name === 'string') limpo.name = limpo.name.trim();
  // undefined some no JSON; quem quer limpar o campo manda null
  for (const chave of Object.keys(limpo)) {
    if (limpo[chave] === undefined) delete limpo[chave];
  }
  return limpo;
}

/** Payload de insert: pasto e suplemento "vazio"/"Nenhum" viram null. */
function sanitizarInsertDeLote(farmId: string, dados: Omit<LotInput, 'farm_id'>): Record<string, unknown> {
  const limpo: Record<string, unknown> = {
    ...dados,
    id: crypto.randomUUID(),
    farm_id: farmId,
    name: dados.name.trim(),
    pasture_id: idOuNulo(dados.pasture_id),
    supplement_id: idOuNulo(dados.supplement_id),
  };
  for (const chave of Object.keys(limpo)) {
    if (limpo[chave] === undefined) delete limpo[chave];
  }
  return limpo;
}

export interface ResultadoAjusteQuantidade {
  code: string;
  message: string;
}

interface RespostaRpcLote {
  success: boolean;
  code: string;
  message: string;
  arquivado?: boolean;
  animais_zerados?: number;
  animais_restaurados?: number;
}

export interface ResultadoExclusaoLote {
  /** LOTE_EXCLUIDO, LOTE_ARQUIVADO, LOTE_JA_ARQUIVADO ou PENDENTE_OFFLINE */
  code: string;
  message: string;
  /** true quando o lote foi arquivado (tinha histórico ou animais) em vez de apagado */
  arquivado: boolean;
  /** Animais zerados no arquivamento (guardados no lote arquivado) */
  animaisZerados: number;
  offline: boolean;
}

export interface ResultadoDesarquivamento {
  code: string;
  message: string;
  /** Animais devolvidos ao lote (os que foram zerados ao arquivar) */
  animaisRestaurados: number;
}

/** Recusa de regra vinda do banco (ex.: lote ainda tem animais). */
export class LoteRecusadoError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'LoteRecusadoError';
    this.code = code;
  }
}

/** Recusas que não mudam numa nova tentativa: a fila offline descarta a operação. */
const RECUSAS_DEFINITIVAS = new Set(['LOTE_COM_ANIMAIS', 'PERMISSAO_NEGADA', 'LOTE_NAO_ENCONTRADO']);

/**
 * Erro de gravação na fila que não muda numa nova tentativa (ex.: o pasto já
 * ganhou outro lote ativo — 23505): sai da fila e o usuário vê o motivo.
 * Devolve false para erros que valem nova tentativa (rede, sessão).
 */
async function recusarOperacaoDeLote(error: unknown, titulo: string): Promise<boolean> {
  const { ehErroPastoOcupado, mensagemErroLote } = await import('@/entities/lots/loteDoPasto');
  const codigo = (error as { code?: string } | null)?.code ?? '';
  const definitivo = ehErroPastoOcupado(error) || /^(23|22)\d{3}$/.test(codigo) || codigo === '42501';
  if (!definitivo) return false;
  const { toast } = await import('sonner');
  toast.error(titulo, { description: mensagemErroLote(error), duration: 10000 });
  return true;
}

/**
 * Exclui um lote pela RPC `excluir_lote`. O banco decide:
 * sem animais e sem histórico → apaga; com histórico → arquiva;
 * com animais → só arquiva (zerando a quantidade) se `zerarAnimais` vier true,
 * que é a confirmação explícita do usuário. Sem ela, recusa (LOTE_COM_ANIMAIS).
 */
async function excluirLote(
  lotId: string,
  motivo?: string | null,
  zerarAnimais = false,
): Promise<ResultadoExclusaoLote> {
  const { data, error } = await supabase.rpc('excluir_lote', {
    p_lot_id: lotId,
    p_motivo: motivo?.trim() || null,
    p_zerar_animais: zerarAnimais,
  });

  if (error) throw error;

  const result = data as RespostaRpcLote | null;
  if (!result?.success) {
    throw new LoteRecusadoError(result?.code || 'ERRO', result?.message || 'Não foi possível excluir o lote.');
  }

  return {
    code: result.code,
    message: result.message,
    arquivado: !!result.arquivado,
    animaisZerados: result.animais_zerados ?? 0,
    offline: false,
  };
}

async function desarquivarLote(lotId: string): Promise<ResultadoDesarquivamento> {
  const { data, error } = await supabase.rpc('desarquivar_lote', { p_lot_id: lotId });

  if (error) throw error;

  const result = data as RespostaRpcLote | null;
  if (!result?.success) {
    throw new LoteRecusadoError(result?.code || 'ERRO', result?.message || 'Não foi possível desarquivar o lote.');
  }

  return { code: result.code, message: result.message, animaisRestaurados: result.animais_restaurados ?? 0 };
}

export const herdService = {
  async create(farmId: string, lotData: Omit<LotInput, 'farm_id'>) {
    const cleanData = sanitizarInsertDeLote(farmId, lotData) as Record<string, unknown> & { id: string };

    // Offline: enfileira para sincronização posterior
    if (!navigator.onLine) {
      await addToQueue('lot', 'upsert', cleanData);
      return { id: cleanData.id, offline: true };
    }

    // Online: insere diretamente no Supabase
    const { error } = await supabase.from('lots').insert(cleanData);
    if (error) throw error;
    return { id: cleanData.id, offline: false };
  },

  /**
   * Update comum do lote (nome, pasto, suplemento, categoria, sexo, peso, raças).
   * Não envia `animal_count` — para mudar a quantidade use `ajustarQuantidade`.
   */
  async update(farmId: string, lotId: string, lotData: LotUpdateInput) {
    const sanitized = sanitizarUpdateDeLote(lotData as Record<string, unknown>);

    // Offline: enfileira para sincronização posterior
    if (!navigator.onLine) {
      // Lote criado offline e ainda na fila: junta as mudanças no insert
      // pendente (a fila guarda uma operação por id e trocaria o insert).
      if (await mesclarNoInsertPendente(farmId, lotId, sanitized)) return { id: lotId, offline: true };
      const fila = await getQueue();
      const updatePendente = fila.find((op) => op.entity === 'lot' && op.action === 'upsert' && op.payload.id === lotId);
      const base = updatePendente ? updatePendente.payload : { _modo: MODO_UPDATE };
      await addToQueue('lot', 'upsert', { ...base, ...sanitized, id: lotId, farm_id: farmId });
      return { id: lotId, offline: true };
    }

    // Online: atualiza diretamente no Supabase e confere quantas linhas mudaram.
    const { data, error } = await supabase.from('lots').update(sanitized).eq('id', lotId).select('id');
    if (error) throw error;
    if (!data || data.length === 0) {
      // 0 linhas: o lote ainda não chegou ao servidor (criado offline, insert na
      // fila). Sem isto a tela dizia "Lote atualizado" e o insert depois gravava
      // os valores antigos.
      if (await mesclarNoInsertPendente(farmId, lotId, sanitized)) {
        void herdService.syncOfflineQueue();
        return { id: lotId, offline: true };
      }
      throw new LoteRecusadoError('LOTE_NAO_ENCONTRADO', 'Lote não encontrado ou sem permissão para editá-lo.');
    }
    return { id: lotId, offline: false };
  },

  /**
   * Ajuste manual da contagem pela RPC `ajustar_quantidade_lote` (só admin ou
   * capataz do retiro; não aceita lote arquivado). Exige conexão: um valor
   * absoluto aplicado mais tarde desfaria mortes/transferências do meio tempo.
   */
  async ajustarQuantidade(lotId: string, novaQuantidade: number, motivo: string): Promise<ResultadoAjusteQuantidade> {
    if (!navigator.onLine) {
      throw new Error('Conecte-se à internet para ajustar a quantidade de animais do lote.');
    }
    if (!Number.isInteger(novaQuantidade) || novaQuantidade < 0) {
      throw new LoteRecusadoError('DADOS_INVALIDOS', 'A quantidade precisa ser um número inteiro, zero ou maior.');
    }
    const motivoLimpo = motivo.trim();
    if (!motivoLimpo) {
      throw new LoteRecusadoError('DADOS_INVALIDOS', 'Informe o motivo do ajuste da quantidade.');
    }

    const { data, error } = await supabase.rpc('ajustar_quantidade_lote', {
      p_lot_id: lotId,
      p_nova_quantidade: novaQuantidade,
      p_motivo: motivoLimpo,
    });
    if (error) throw error;

    const result = data as RespostaRpcLote | null;
    if (!result?.success) {
      throw new LoteRecusadoError(result?.code || 'ERRO', result?.message || 'Não foi possível ajustar a quantidade.');
    }
    return { code: result.code, message: result.message };
  },

  /**
   * `zerarAnimais`: o usuário confirmou que a quantidade do lote será zerada
   * para arquivá-lo. Sem essa confirmação, o banco recusa lote com animais.
   */
  async delete(
    farmId: string,
    lotId: string,
    motivo?: string | null,
    zerarAnimais = false,
  ): Promise<ResultadoExclusaoLote> {
    // Offline: enfileira a exclusão; o banco decide (apagar/arquivar) ao sincronizar
    if (!navigator.onLine) {
      await addToQueue('lot', 'delete', {
        id: lotId,
        farm_id: farmId,
        motivo: motivo?.trim() || null,
        zerar_animais: zerarAnimais,
      });
      return {
        code: 'PENDENTE_OFFLINE',
        message: 'Exclusão salva offline. Ela será enviada quando a conexão voltar.',
        arquivado: false,
        animaisZerados: 0,
        offline: true,
      };
    }

    return excluirLote(lotId, motivo, zerarAnimais);
  },

  /** Devolve um lote arquivado às listas, com os animais guardados (só admin; exige conexão). */
  async desarquivar(lotId: string): Promise<ResultadoDesarquivamento> {
    if (!navigator.onLine) {
      throw new Error('Conecte-se à internet para desarquivar o lote.');
    }
    return desarquivarLote(lotId);
  },

  async createBulk(farmId: string, lotsData: Omit<LotInput, 'farm_id'>[]) {
    const validLots = lotsData.filter(
      (l) => l.name && l.pasture_id && l.animal_count && l.animal_count > 0
    );

    if (validLots.length === 0) {
      throw new Error('Preencha os dados básicos (Nome, Pasto e Qtd) de pelo menos um lote.');
    }

    const lotsToInsert = validLots.map((l) => sanitizarInsertDeLote(farmId, l) as Record<string, unknown> & { id: string });

    // Offline: enfileira cada lote para sincronização posterior
    if (!navigator.onLine) {
      for (const lot of lotsToInsert) {
        await addToQueue('lot', 'upsert', lot);
      }
      return { ids: lotsToInsert.map((l) => l.id), offline: true };
    }

    // Online: insere diretamente no Supabase
    const { error } = await supabase.from('lots').insert(lotsToInsert);
    if (error) throw error;
    return { ids: lotsToInsert.map((l) => l.id), offline: false };
  },

  /**
   * Sincroniza todas as operações pendentes de lotes da fila offline.
   * Processa apenas a entidade 'lot', sem afetar outras entidades.
   */
  async syncOfflineQueue(): Promise<QueueResult> {
    return processQueue(async (op: QueuedOperation): Promise<boolean> => {
      if (op.entity !== 'lot') return false;

      if (op.action === 'upsert') {
        // Update feito offline: só os campos alterados, nunca animal_count
        if (op.payload._modo === MODO_UPDATE) {
          const id = op.payload.id as string;
          const { error } = await supabase
            .from('lots')
            .update(sanitizarUpdateDeLote(op.payload))
            .eq('id', id);
          if (error) {
            if (await recusarOperacaoDeLote(error, 'Alteração de lote feita offline não foi aplicada')) return true;
            throw error;
          }
          return true;
        }

        // Lote criado offline. `ignoreDuplicates`: se o insert já tinha chegado
        // (reenvio depois de resposta perdida), não regrava o lote — regravar
        // desfaria mortes/nascimentos/transferências lançados no meio tempo.
        const payload = { ...op.payload };
        const editado = payload[EDITADO_APOS_CRIACAO] === true;
        delete payload._modo;
        delete payload[EDITADO_APOS_CRIACAO];
        const { data, error } = await supabase
          .from('lots')
          .upsert(payload, { onConflict: 'id', ignoreDuplicates: true })
          .select('id');
        if (error) {
          if (await recusarOperacaoDeLote(error, 'Lote criado offline não foi salvo')) return true;
          throw error;
        }
        const jaExistia = Array.isArray(data) && data.length === 0;
        if (jaExistia && editado) {
          // O lote já estava no servidor: aplica só as edições (nunca animal_count).
          const { error: erroUpdate } = await supabase
            .from('lots')
            .update(sanitizarUpdateDeLote(payload))
            .eq('id', op.payload.id as string);
          if (erroUpdate) {
            if (await recusarOperacaoDeLote(erroUpdate, 'Alteração de lote feita offline não foi aplicada')) return true;
            throw erroUpdate;
          }
        }
        return true;
      }

      if (op.action === 'delete') {
        const id = op.payload.id as string;
        const motivo = (op.payload.motivo as string | null | undefined) ?? null;
        // Operações enfileiradas antes da 0030 não têm o campo: sem confirmação
        const zerarAnimais = op.payload.zerar_animais === true;
        try {
          await excluirLote(id, motivo, zerarAnimais);
        } catch (err) {
          // Recusa de regra não muda numa nova tentativa: tira da fila e avisa.
          if (err instanceof LoteRecusadoError && RECUSAS_DEFINITIVAS.has(err.code)) {
            if (err.code !== 'LOTE_NAO_ENCONTRADO') {
              const { toast } = await import('sonner');
              toast.warning(`Exclusão de lote não aplicada: ${err.message}`);
            }
            return true;
          }
          throw err;
        }
        return true;
      }

      return false;
    }, 'lot');
  },
};
