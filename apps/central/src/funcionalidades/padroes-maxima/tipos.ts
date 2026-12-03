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

export type CategoriasDeExemplo = {
  readonly documento: DocumentoDoPadrao;
  readonly consumoMaximoPercentualDoPv: number;
  readonly editando: string;
  readonly categorias: ReadonlyArray<CategoriaAnimal>;
  readonly versoes: ReadonlyArray<VersaoDoPadrao>;
  readonly aoPublicar: {
    readonly fazendasRecalculadas: number;
    readonly planosMantidos: number;
    readonly consultoresAvisados: number;
    readonly versaoAnterior: number;
  };
};

export type FatorDeCondicao = {
  readonly escore: number;
  readonly rotulo: string;
  readonly fator: number;
  readonly fatorOriginal: number;
};

export type ToleranciaDeSuplemento = {
  readonly id: string;
  readonly suplemento: string;
  readonly minimo: number;
  readonly minimoOriginal: number;
  readonly maximo: number;
  readonly maximoOriginal: number;
  readonly observacao: string;
};

export type FatoresDeExemplo = {
  readonly documento: DocumentoDoPadrao;
  readonly fatores: ReadonlyArray<FatorDeCondicao>;
  readonly tolerancias: ReadonlyArray<ToleranciaDeSuplemento>;
};

export type SeloDaCelula = 'nenhum' | 'ok' | 'warning' | 'danger';

export type CelulaDoPadrao = {
  readonly texto: string;
  readonly situacao: 'normal' | 'alterada' | 'discreta';
  readonly selo: SeloDaCelula;
};

export type ColunaDoPadrao = { readonly rotulo: string; readonly alinhamento: 'esquerda' | 'direita' };

export type LinhaDoPadrao = { readonly id: string; readonly celulas: ReadonlyArray<CelulaDoPadrao> };

export type TabelaDoPadraoDeExemplo = {
  readonly documento: DocumentoDoPadrao;
  readonly colunas: ReadonlyArray<ColunaDoPadrao>;
  readonly linhas: ReadonlyArray<LinhaDoPadrao>;
  readonly nota: string;
};

export type EstadoDaFaixa = 'ok' | 'warning' | 'danger';

export type FaixaDoSemaforo = { readonly estado: EstadoDaFaixa; readonly texto: string; readonly peso: number };

export type IndicadorDeMeta = {
  readonly id: string;
  readonly nome: string;
  readonly unidade: string;
  readonly logica: string;
  readonly alterado: 'sim' | 'nao';
  readonly faixas: ReadonlyArray<FaixaDoSemaforo>;
};

export type MetasDeExemplo = {
  readonly documento: DocumentoDoPadrao;
  readonly totalDoNucleo: number;
  readonly totalDeOpcionais: number;
  readonly indicadoresDoNucleo: ReadonlyArray<IndicadorDeMeta>;
  readonly indicadoresRestantesDoNucleo: number;
};
