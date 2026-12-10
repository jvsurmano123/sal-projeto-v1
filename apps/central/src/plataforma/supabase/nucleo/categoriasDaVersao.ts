export type CategoriaDaVersao = {
  readonly id: string;
  readonly codigo: string;
  readonly nome: string;
  readonly tecnica: boolean;
  readonly ordem: number;
};

export type RespostaDoRpc = {
  readonly data: ReadonlyArray<CategoriaDaVersao> | null;
  readonly error: { readonly message: string } | null;
  readonly status: number;
};

export type ClienteDeCategoriasDaVersao = {
  readonly rpc: (
    nome: 'categorias_da_versao_do_documento',
    argumentos: { p_documento_versao_id: string },
  ) => PromiseLike<RespostaDoRpc>;
};

export type LeituraDeCategoriasDaVersao =
  | { readonly ok: true; readonly valor: ReadonlyArray<CategoriaDaVersao> }
  | { readonly ok: false; readonly status: number };

export async function lerCategoriasDaVersao(
  cliente: ClienteDeCategoriasDaVersao,
  documentoVersaoId: string,
): Promise<LeituraDeCategoriasDaVersao> {
  const { data, error, status } = await cliente.rpc('categorias_da_versao_do_documento', {
    p_documento_versao_id: documentoVersaoId,
  });
  return error === null ? { ok: true, valor: data ?? [] } : { ok: false, status };
}
