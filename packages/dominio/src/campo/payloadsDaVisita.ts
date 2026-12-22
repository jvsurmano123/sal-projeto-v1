import type { MedidaRespondida } from '../gestao/respostaDoItem.ts';

export type LocalDoCampo = {
  readonly latitude: number;
  readonly longitude: number;
  readonly precisaoEmMetros: number;
};

export type PayloadsDaVisita = {
  readonly visita_aberta: {
    readonly visitaId: string;
    readonly objetivo: string;
    readonly hora: string;
    readonly local: LocalDoCampo;
    readonly em: string;
    readonly kmInicial?: number | undefined;
    readonly roteiroVersaoId?: string | undefined;
  };
  readonly roteiro_item: {
    readonly visitaId: string;
    readonly itemId: string;
    readonly situacao: 'ok' | 'atencao' | 'problema';
    readonly fotoRef: string | null;
    readonly em: string;
    readonly medidas?: ReadonlyArray<MedidaRespondida> | undefined;
    readonly observacao?: string | undefined;
    readonly quantidadeDeFotos?: number | undefined;
    readonly fotosDescartadas?: number | undefined;
  };
  readonly observacao: { readonly visitaId: string; readonly texto: string; readonly em: string };
  readonly odometro_inicial: {
    readonly visitaId: string;
    readonly km: number;
    readonly fotoRef: string | null;
    readonly em: string;
  };
  readonly odometro_final: {
    readonly visitaId: string;
    readonly km: number;
    readonly fotoRef: string | null;
    readonly em: string;
  };
  readonly visita_encerrada: {
    readonly visitaId: string;
    readonly local: LocalDoCampo;
    readonly em: string;
    readonly tempoNaFazendaMinutos: number | null;
  };
  readonly acao_gerada: {
    readonly acaoId: string;
    readonly visitaId: string;
    readonly itemId: string;
    readonly titulo: string;
    readonly detalhe: string | null;
    readonly area: AreaDaAcaoGerada;
    readonly prioridade: 'baixa' | 'media' | 'alta';
    readonly prazo: string;
    readonly responsavelId: string;
    readonly em: string;
  };
  readonly acao_validada: { readonly acaoId: string; readonly visitaId: string | null; readonly em: string };
  readonly acao_reaberta: {
    readonly acaoId: string;
    readonly visitaId: string | null;
    readonly motivo: string;
    readonly em: string;
  };
};

export type AreaDaAcaoGerada = 'nutricao' | 'pastagem' | 'rebanho' | 'sanitario' | 'gestao';
