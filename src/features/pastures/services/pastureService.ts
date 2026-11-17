import { supabase } from '@/lib/supabase';

interface RespostaExcluirPastures {
  success: boolean;
  code: string;
  message: string;
  /** Nomes dos pastos com lote ativo com animais (quando code = PASTO_COM_ANIMAIS) */
  pastos_com_animais?: unknown;
}

/** Recusa de `excluir_pastures` (pasto com animais, sem permissão…). */
export class ExclusaoPastoRecusadaError extends Error {
  readonly code: string;
  /** Pastos que impediram a exclusão (lote ativo com animais) */
  readonly pastosComAnimais: string[];

  constructor(code: string, message: string, pastosComAnimais: string[] = []) {
    super(message);
    this.name = 'ExclusaoPastoRecusadaError';
    this.code = code;
    this.pastosComAnimais = pastosComAnimais;
  }
}

/** Aceita `['S 15', ...]` ou `[{ nome | name: 'S 15' }, ...]`. */
export function nomesDosPastos(valor: unknown): string[] {
  if (!Array.isArray(valor)) return [];
  return valor
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        const o = item as Record<string, unknown>;
        const nome = o.nome ?? o.name ?? o.pasture_name ?? o.pasto;
        return typeof nome === 'string' ? nome : '';
      }
      return '';
    })
    .filter((nome) => nome.length > 0);
}

interface RespostaExcluirRetiro {
  success: boolean;
  code: string;
  message: string;
  /** Pastos com animais que impediram a exclusão (RETIRO_COM_ANIMAIS). */
  pastos_com_animais?: unknown;
  /** Lista genérica de pastos, se o banco devolver. */
  pastos?: unknown;
}

/** Recusa de `excluir_retiro` (retiro com animais, com histórico, sem permissão…). */
export class ExclusaoRetiroRecusadaError extends Error {
  readonly code: string;
  readonly pastos: string[];

  constructor(code: string, message: string, pastos: string[] = []) {
    super(message);
    this.name = 'ExclusaoRetiroRecusadaError';
    this.code = code;
    this.pastos = pastos;
  }
}

export const pastureService = {
  /**
   * Exclui um retiro pela RPC `excluir_retiro` (só admin). O banco recusa se
   * algum pasto do retiro tiver animais (RETIRO_COM_ANIMAIS) ou histórico
   * (RETIRO_COM_HISTORICO), devolvendo os nomes em `pastos`. Antes, o app
   * apagava o retiro direto e o banco levava pastos e cochos em cascata,
   * deixando lotes sem pasto.
   */
  async excluirRetiro(retiroId: string): Promise<{ code: string; message: string }> {
    if (!navigator.onLine) {
      throw new Error('Conecte-se à internet para excluir o retiro.');
    }
    const { data, error } = await supabase.rpc('excluir_retiro', { p_retiro_id: retiroId });
    if (error) throw error;

    const resposta = data as RespostaExcluirRetiro | null;
    if (!resposta?.success) {
      throw new ExclusaoRetiroRecusadaError(
        resposta?.code || 'ERRO',
        resposta?.message || 'Não foi possível excluir o retiro.',
        nomesDosPastos(resposta?.pastos_com_animais ?? resposta?.pastos),
      );
    }
    return { code: resposta.code, message: resposta.message };
  },

  /**
   * Exclui pastos pela RPC `excluir_pastures`. O banco recusa tudo se algum
   * pasto tiver lote ativo com animais (PASTO_COM_ANIMAIS, com os nomes),
   * arquiva os lotes ativos zerados e apaga cochos e pastos numa transação.
   * Nenhum lote é desvinculado do pasto pelo app.
   */
  async excluirPastures(ids: string[]): Promise<{ code: string; message: string }> {
    if (ids.length === 0) return { code: 'PASTOS_EXCLUIDOS', message: 'Nenhum pasto selecionado.' };
    if (!navigator.onLine) {
      throw new Error('Conecte-se à internet para excluir pastos.');
    }

    const { data, error } = await supabase.rpc('excluir_pastures', { p_pasture_ids: ids });
    if (error) throw error;

    const resposta = data as RespostaExcluirPastures | null;
    if (!resposta?.success) {
      throw new ExclusaoPastoRecusadaError(
        resposta?.code || 'ERRO',
        resposta?.message || 'Não foi possível excluir os pastos.',
        nomesDosPastos(resposta?.pastos_com_animais),
      );
    }
    return { code: resposta.code, message: resposta.message };
  },
};
