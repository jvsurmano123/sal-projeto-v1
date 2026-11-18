import { supabase } from '@/lib/supabase';
import { efeitosPendentes, enfileirar } from '@/lib/outbox';
import {
  sanitizarUpdateDeLote,
  type AjusteQuantidade,
  type LoteNovo,
  type PayloadLoteCriar,
  type PayloadLoteEditar,
  type PayloadLoteAjustarQuantidade,
  type PayloadLoteExcluir,
} from '@/lib/outbox/executores/rebanho';
import { idOuNulo } from '@/entities/lots/campos';

export { sanitizarUpdateDeLote };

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

interface RespostaRpcLote {
  success: boolean;
  code: string;
  message: string;
  arquivado?: boolean;
  animais_zerados?: number;
  animais_restaurados?: number;
}

export interface ResultadoExclusaoLote {
  /** PENDENTE_ENVIO: a exclusão foi salva na outbox; o banco decide (apagar/arquivar) ao receber */
  code: string;
  message: string;
  /** Mantido por compatibilidade: a decisão (apagar/arquivar) só sai no envio. */
  arquivado: boolean;
  /** Mantido por compatibilidade: a quantidade zerada só sai no envio. */
  animaisZerados: number;
  /** true quando foi salvo sem conexão. */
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

function estaOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/** Opções de `herdService.update`. */
export interface OpcoesUpdateLote {
  /** Nome atual do lote (só para a descrição na tela de Pendências). */
  nome?: string;
  /**
   * Ajuste manual da quantidade (novo saldo ABSOLUTO + motivo), enviado pela
   * RPC `ajustar_quantidade_lote` em um item PRÓPRIO da outbox
   * (`lote_ajustar_quantidade`) que depende da edição (issue #44).
   */
  ajuste?: AjusteQuantidade;
}

/**
 * Há lançamento aguardando envio que mexe nas cabeças deste lote (morte,
 * nascimento, transferência ou outro ajuste)? Itens que falharam de vez não
 * contam: o efeito deles já foi desfeito (#36).
 */
async function temLancamentoPendenteNasCabecas(lotId: string): Promise<boolean> {
  const efeitos = await efeitosPendentes();
  return efeitos.some(
    (e) =>
      (e.tipo === 'animais_lote' && e.loteId === lotId) ||
      (e.tipo === 'lote_alterado' && e.loteId === lotId && 'animal_count' in e.campos),
  );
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
  /**
   * Cria o lote: grava na outbox (`lote_criar`, id gerado no cliente = chave de
   * idempotência). O executor faz insert com ON CONFLICT (id) DO NOTHING, então
   * reenviar nunca regrava a quantidade inicial por cima de mortes/nascimentos.
   */
  async create(farmId: string, lotData: Omit<LotInput, 'farm_id'>) {
    const lote = sanitizarInsertDeLote(farmId, lotData) as LoteNovo;
    const payload: PayloadLoteCriar = { lote };
    await enfileirar('lote_criar', payload, { id: lote.id, farmId });
    return { id: lote.id, offline: !estaOnline() };
  },

  /**
   * Update comum do lote (nome, pasto, suplemento, categoria, sexo, peso, raças),
   * salvo na outbox (`lote_editar`). Nunca envia `animal_count`; para mudar a
   * quantidade, passe `opcoes.ajuste`: vira um 2º item, dependente da edição, que
   * chama a RPC `ajustar_quantidade_lote` (cada um com estado próprio em Pendências).
   * Lote criado offline: a edição depende do item que cria o lote (automático).
   */
  async update(farmId: string, lotId: string, lotData: LotUpdateInput, opcoes: OpcoesUpdateLote = {}) {
    const payload: PayloadLoteEditar = {
      lote_id: lotId,
      farm_id: farmId,
      campos: sanitizarUpdateDeLote(lotData as Record<string, unknown>),
      nome: opcoes.nome,
    };
    let ajuste: PayloadLoteAjustarQuantidade | undefined;
    if (opcoes.ajuste) {
      const nova = opcoes.ajuste.nova_quantidade;
      if (!Number.isInteger(nova) || nova < 0) {
        throw new LoteRecusadoError('DADOS_INVALIDOS', 'A quantidade precisa ser um número inteiro, zero ou maior.');
      }
      const motivo = opcoes.ajuste.motivo.trim();
      if (!motivo) throw new LoteRecusadoError('DADOS_INVALIDOS', 'Informe o motivo do ajuste da quantidade.');
      // Issue #34: o ajuste grava um saldo absoluto calculado agora; com morte,
      // nascimento ou transferência deste lote ainda na fila, o saldo nasce velho.
      // Nada é salvo (nem a edição dos outros campos): o usuário tenta de novo depois.
      if (await temLancamentoPendenteNasCabecas(lotId)) {
        throw new LoteRecusadoError(
          'AJUSTE_COM_PENDENCIA',
          'Este lote tem lançamentos aguardando envio (morte, nascimento, transferência ou outro ajuste). ' +
            'Espere o envio terminar (ou resolva em Pendências) e ajuste a quantidade depois. Nada foi salvo.',
        );
      }
      ajuste = { lote_id: lotId, farm_id: farmId, nova_quantidade: nova, motivo, nome: opcoes.nome };
      // Contagem que o formulário leu: o executor recusa o ajuste se o lote mudou desde então
      if (typeof opcoes.ajuste.quantidade_base === 'number') ajuste.quantidade_base = opcoes.ajuste.quantidade_base;
      // Itens pendentes cujo efeito já estava na contagem lida (ver `AjusteQuantidade.itens_na_base`)
      if (opcoes.ajuste.itens_na_base) ajuste.itens_na_base = [...opcoes.ajuste.itens_na_base];
    }
    const temCampos = Object.keys(payload.campos).length > 0;
    // Sem campos para gravar, só o ajuste entra (não sobra um item de edição vazio).
    const edicao = temCampos || !ajuste ? await enfileirar('lote_editar', payload, { farmId }) : undefined;
    if (ajuste) {
      try {
        await enfileirar(
          'lote_ajustar_quantidade',
          { ...ajuste, apos_edicao: !!edicao },
          { farmId, dependeDe: edicao ? [edicao.id] : undefined },
        );
      } catch (erro) {
        // Os dois enfileirar não são atômicos: se este falhar depois da edição já
        // gravada, a edição segue na fila. Diga isso, para o usuário não refazer tudo.
        if (!edicao) throw erro;
        throw new LoteRecusadoError(
          'AJUSTE_NAO_SALVO',
          'A alteração do lote foi salva, mas o ajuste da quantidade não. Abra o lote e ajuste a quantidade de novo.',
        );
      }
    }
    return { id: lotId, offline: !estaOnline() };
  },

  /**
   * Exclusão salva na outbox (`lote_excluir`); o executor chama a RPC
   * `excluir_lote` e o banco decide: sem animais e sem histórico → apaga;
   * com histórico → arquiva; com animais → só arquiva (zerando) se
   * `zerarAnimais` vier true, que é a confirmação explícita do usuário.
   * Recusa (ex.: LOTE_COM_ANIMAIS) aparece em "Pendências com problema".
   */
  async delete(
    farmId: string,
    lotId: string,
    motivo?: string | null,
    zerarAnimais = false,
    opcoes: { nome?: string } = {},
  ): Promise<ResultadoExclusaoLote> {
    const payload: PayloadLoteExcluir = {
      lote_id: lotId,
      farm_id: farmId,
      motivo: motivo?.trim() || null,
      zerar_animais: zerarAnimais,
      nome: opcoes.nome,
    };
    await enfileirar('lote_excluir', payload, { farmId });
    const online = estaOnline();
    return {
      code: 'PENDENTE_ENVIO',
      message: online
        ? 'Exclusão do lote salva. Ela está sendo enviada ao servidor.'
        : 'Exclusão salva offline. Ela será enviada quando a conexão voltar.',
      arquivado: false,
      animaisZerados: 0,
      offline: !online,
    };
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

    const lotes = validLots.map((l) => sanitizarInsertDeLote(farmId, l) as LoteNovo);
    // Um item por lote: se um for recusado (ex.: pasto ocupado), os outros seguem
    for (const lote of lotes) {
      await enfileirar('lote_criar', { lote } satisfies PayloadLoteCriar, { id: lote.id, farmId });
    }
    return { ids: lotes.map((l) => l.id), offline: !estaOnline() };
  },
};
