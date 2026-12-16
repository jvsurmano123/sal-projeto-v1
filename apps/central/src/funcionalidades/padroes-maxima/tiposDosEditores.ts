export type PesoDaNota = {
  readonly id: string;
  readonly rotulo: string;
  readonly percentual: number;
  readonly original: number;
  readonly restricao: string;
};

export type LinhaDeTempo = { readonly rotulo: string; readonly horas: string };

export type ItemDoRoteiro = {
  readonly id: string;
  readonly pergunta: string;
  readonly tipo: string;
  readonly detalheDoTipo: string;
  readonly marca: string;
  readonly situacao: 'normal' | 'novo';
  readonly sugereAcao: 'sim' | 'nao';
  readonly fotoObrigatoria: 'sim' | 'nao';
  readonly recomendacaoLigada: string;
};

export type SecaoDoRoteiro = {
  readonly id: string;
  readonly titulo: string;
  readonly quantidade: number;
  readonly itens: ReadonlyArray<ItemDoRoteiro>;
};

export type BlocoDoPop =
  | { readonly tipo: 'texto'; readonly texto: string }
  | { readonly tipo: 'passo'; readonly texto: string; readonly foto: string }
  | { readonly tipo: 'atencao'; readonly texto: string };

export type ArtigoDaTrilha = {
  readonly id: string;
  readonly titulo: string;
  readonly trilha: string;
  readonly publico: string;
  readonly situacao: 'normal' | 'alterado';
};
