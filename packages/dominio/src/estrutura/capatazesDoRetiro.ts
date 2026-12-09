import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';

export type PessoaNaFazendaParaCapataz = {
  readonly usuarioId: string;
  readonly perfil: string;
  readonly ativo: boolean;
};

export type ErroAoEscolherCapatazes =
  | { readonly codigo: 'capataz_fora_da_fazenda'; readonly usuarioId: string }
  | { readonly codigo: 'pessoa_nao_e_capataz'; readonly usuarioId: string };

const PERFIL_CAPATAZ = 'capataz';

function ehCapatazAtivo(pessoa: PessoaNaFazendaParaCapataz): boolean {
  return pessoa.ativo && pessoa.perfil === PERFIL_CAPATAZ;
}

export function conferirCapatazesDoRetiro(
  pessoas: ReadonlyArray<PessoaNaFazendaParaCapataz>,
  escolhidos: ReadonlyArray<string>,
): Resultado<ReadonlyArray<string>, ErroAoEscolherCapatazes> {
  const capatazes = new Set(pessoas.filter(ehCapatazAtivo).map((pessoa) => pessoa.usuarioId));
  const foraDaFazenda = escolhidos.find((usuarioId) => !pessoas.some((pessoa) => pessoa.usuarioId === usuarioId));
  if (foraDaFazenda !== undefined) return falha({ codigo: 'capataz_fora_da_fazenda', usuarioId: foraDaFazenda });
  const naoCapataz = escolhidos.find((usuarioId) => !capatazes.has(usuarioId));
  if (naoCapataz !== undefined) return falha({ codigo: 'pessoa_nao_e_capataz', usuarioId: naoCapataz });
  return sucesso([...new Set(escolhidos)]);
}
