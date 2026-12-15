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
