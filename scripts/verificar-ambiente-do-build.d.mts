export type ResultadoDoAmbienteDoBuild =
  | { readonly ok: true; readonly valor: string }
  | { readonly ok: false; readonly erro: string };

export declare function lerVariavel(conteudo: string, nome: string): string | undefined;
export declare function validarAmbienteDoBuild(caminho: string, esperado: string): ResultadoDoAmbienteDoBuild;
