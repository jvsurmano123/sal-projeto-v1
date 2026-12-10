import type {
  AjusteLocalDaFazenda,
  AjusteLocalDoPasto,
  CurvaDeGanhoDoGrupo,
  Fracao,
  Fuso,
  Hectares,
  ParametrosDaForrageira,
  ParametrosDeManejo,
  TabelaDeUaDeReferencia,
  TamanhoMaximoDeLote,
} from '@central/dominio';
import type { Leitura } from '../compartilhado/portas.ts';
import type { FichaDoPasto } from './fichaDoPasto.ts';
import type { VedacaoDoPasto } from './portasDoCadastro.ts';

export type PastoDaFazenda = {
  readonly pastoId: string;
  readonly nome: string;
  readonly retiroId: string;
  readonly areaFormada: Hectares;
  readonly areaOficial?: Hectares | null;
  readonly areaCalculada?: Hectares | null;
  readonly origemDaArea?: 'oficial' | 'calculada';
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
  readonly lerFichaDoPasto?: (fazendaId: string, pastoId: string) => Leitura<FichaDoPasto>;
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
    readonly curvasDeGanho: ReadonlyArray<CurvaDeGanhoDoGrupo>;
  };
  readonly categorias: { readonly versao: number; readonly uaDeReferencia: TabelaDeUaDeReferencia };
};

export type LeitorDePadroes = {
  readonly lerPadroesVigentes: () => Leitura<PadroesVigentes>;
  readonly lerAjusteDaFazenda: (fazendaId: string) => Leitura<AjusteLocalDaFazenda | undefined>;
};

export type FazendaDaPastagem = { readonly id: string; readonly fuso: Fuso };

export type NomeNaPastagem = { readonly id: string; readonly nome: string };

export type CochosDoPasto = { readonly pastoId: string; readonly cochos: number };

export type LeitorDoCadastroDaPastagem = {
  readonly lerFazenda: (fazendaId: string) => Promise<FazendaDaPastagem | undefined>;
  readonly lerRetiros: (fazendaId: string) => Promise<ReadonlyArray<NomeNaPastagem>>;
  readonly lerForrageiras: () => Promise<ReadonlyArray<NomeNaPastagem>>;
  readonly lerCochos: (fazendaId: string) => Promise<ReadonlyArray<CochosDoPasto>>;
};
