import type {
  AjusteLocalDaFazenda,
  AjusteLocalDoPasto,
  Fracao,
  Hectares,
  ParametrosDaForrageira,
  ParametrosDeManejo,
  TabelaDeUaDeReferencia,
  TamanhoMaximoDeLote,
} from '@central/dominio';
import type { Leitura } from '../compartilhado/portas.ts';
import type { VedacaoDoPasto } from './portasDoCadastro.ts';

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

export type VedacaoNaLotacao = Pick<VedacaoDoPasto, 'pastoId' | 'vedacao'>;

export type LeitorDePastagem = {
  readonly lerPastos: (fazendaId: string) => Leitura<ReadonlyArray<PastoDaFazenda>>;
  readonly lerParametrosDosPastos: (fazendaId: string) => Leitura<ReadonlyArray<ParametrosDoPastoNaFazenda>>;
  readonly lerVedacoes: (fazendaId: string) => Leitura<ReadonlyArray<VedacaoNaLotacao>>;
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
  readonly lerPadroesVigentes: () => Leitura<PadroesVigentes>;
  readonly lerAjusteDaFazenda: (fazendaId: string) => Leitura<AjusteLocalDaFazenda | undefined>;
};
