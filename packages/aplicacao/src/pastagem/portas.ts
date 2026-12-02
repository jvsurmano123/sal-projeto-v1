import type {
  AjusteLocalDaFazenda,
  AjusteLocalDoPasto,
  Fracao,
  Hectares,
  ParametrosDaForrageira,
  ParametrosDeManejo,
  TabelaDeUaDeReferencia,
  TamanhoMaximoDeLote,
  Vedacao,
} from '@central/dominio';

export type PastoDaFazenda = {
  readonly pastoId: string;
  readonly nome: string;
  readonly retiroId: string;
  readonly areaFormada: Hectares;
};

export type ParametrosDoPastoNaFazenda = {
  readonly pastoId: string;
  readonly forrageiraId: string;
  readonly fracaoDeAreaEfetiva: Fracao;
  readonly fracaoDeProducaoEfetiva: Fracao;
  readonly ajuste?: AjusteLocalDoPasto;
};

export type VedacaoDoPasto = { readonly pastoId: string; readonly vedacao: Vedacao };

export type LeitorDePastagem = {
  readonly lerPastos: (fazendaId: string) => Promise<ReadonlyArray<PastoDaFazenda>>;
  readonly lerParametrosDosPastos: (fazendaId: string) => Promise<ReadonlyArray<ParametrosDoPastoNaFazenda>>;
  readonly lerVedacoes: (fazendaId: string) => Promise<ReadonlyArray<VedacaoDoPasto>>;
};

export type MetasDaLotacao = { readonly pastosDentroDoSuporte: Fracao; readonly lotesAdequados: Fracao };

export type PadroesVigentes = {
  readonly forrageiras: {
    readonly versao: number;
    readonly parametros: ReadonlyMap<string, ParametrosDaForrageira>;
  };
  readonly parametrosDeManejo: {
    readonly versao: number;
    readonly manejo: ParametrosDeManejo;
    readonly tamanhoMaximoDeLote: TamanhoMaximoDeLote;
    readonly metas: MetasDaLotacao;
  };
  readonly categorias: { readonly versao: number; readonly uaDeReferencia: TabelaDeUaDeReferencia };
};

export type LeitorDePadroes = {
  readonly lerPadroesVigentes: () => Promise<PadroesVigentes>;
  readonly lerAjusteDaFazenda: (fazendaId: string) => Promise<AjusteLocalDaFazenda | undefined>;
};
