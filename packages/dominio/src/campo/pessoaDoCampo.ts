export type PessoaDoCampo = { readonly usuarioId: string; readonly nome: string };

export type QuemLancou =
  { readonly tipo: 'voce' } | { readonly tipo: 'pessoa'; readonly nome: string } | { readonly tipo: 'outra_pessoa' };

export function quemLancou(
  pessoas: ReadonlyArray<PessoaDoCampo> | undefined,
  autorId: string,
  usuarioId: string,
): QuemLancou {
  if (autorId === usuarioId) return { tipo: 'voce' };
  const nome = pessoas?.find((pessoa) => pessoa.usuarioId === autorId)?.nome.trim() ?? '';
  return nome === '' ? { tipo: 'outra_pessoa' } : { tipo: 'pessoa', nome };
}
