export type GuiaDeExemplo = {
  readonly id: string;
  readonly titulo: string;
  readonly assunto: string;
  readonly referencia: string;
  readonly duracao: string;
  readonly passos: ReadonlyArray<string>;
  readonly blocos?: ReadonlyArray<import('@central/dominio').BlocoDoProcedimento>;
};
