export type DocumentoDoPadrao = {
  readonly versaoPublicada: number;
  readonly baseadoEm: string;
  readonly modoInicial: 'rascunho' | 'publicado';
  readonly alteracoesIniciais: number;
  readonly detalhe: string;
};

export type VersaoDoPadrao = {
  readonly versao: number;
  readonly situacao: 'rascunho' | 'em_uso' | 'anterior';
  readonly detalhe: string;
  readonly quando: string;
};

export type CategoriaAnimal = {
  readonly id: string;
  readonly nome: string;
  readonly sexo: string;
  readonly idade: string;
  readonly pesoDeReferencia: number;
  readonly pesoOriginal: number;
  readonly pesoEstimado: 'sim' | 'nao';
  readonly uaPorCabeca: number;
  readonly uaOriginal: number;
  readonly consumoPercentualDoPv: number;
  readonly consumoOriginal: number;
  readonly passaASer: string;
};

export type SeloDaCelula = 'nenhum' | 'ok' | 'warning' | 'danger';

export type CelulaDoPadrao = {
  readonly texto: string;
  readonly situacao: 'normal' | 'alterada' | 'discreta';
  readonly selo: SeloDaCelula;
};

export type ColunaDoPadrao = { readonly rotulo: string; readonly alinhamento: 'esquerda' | 'direita' };

export type LinhaDoPadrao = { readonly id: string; readonly celulas: ReadonlyArray<CelulaDoPadrao> };

export type EstadoDaFaixa = 'ok' | 'warning' | 'danger';

export type FaixaDoSemaforo = { readonly estado: EstadoDaFaixa; readonly texto: string; readonly peso: number };
