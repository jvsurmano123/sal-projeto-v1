import type { PapelDaPessoaNaFazenda } from '../autorizacao/areasDaCentral.ts';

export type PessoaNaHierarquia = {
  readonly usuarioId: string;
  readonly perfil: PapelDaPessoaNaFazenda;
  readonly retiros: ReadonlyArray<string>;
};

export type MembroDaHierarquia = {
  readonly usuarioId: string;
  readonly retiros: ReadonlyArray<string>;
  readonly ativo: boolean;
};

const VE_TODAS: Readonly<Record<PapelDaPessoaNaFazenda, boolean>> = {
  dono_cliente: true,
  admin: true,
  gerente: true,
  capataz: false,
  vaqueiro: false,
  suplementador: false,
  leitura: false,
};

export function veTodasAsAcoesDaFazenda(perfil: PapelDaPessoaNaFazenda): boolean {
  return VE_TODAS[perfil];
}

function responsaveisVisiveis(
  pessoa: PessoaNaHierarquia,
  equipe: ReadonlyArray<MembroDaHierarquia>,
): ReadonlySet<string> {
  const visiveis = new Set([pessoa.usuarioId]);
  if (pessoa.perfil !== 'capataz') return visiveis;
  const meus = new Set(pessoa.retiros);
  for (const membro of equipe) {
    if (membro.ativo && membro.retiros.some((retiro) => meus.has(retiro))) visiveis.add(membro.usuarioId);
  }
  return visiveis;
}

export function acoesVisiveisPara<Acao extends { readonly responsavelId: string }>(
  acoes: ReadonlyArray<Acao>,
  pessoa: PessoaNaHierarquia,
  equipe: ReadonlyArray<MembroDaHierarquia>,
): ReadonlyArray<Acao> {
  if (veTodasAsAcoesDaFazenda(pessoa.perfil)) return acoes;
  const visiveis = responsaveisVisiveis(pessoa, equipe);
  return acoes.filter((acao) => visiveis.has(acao.responsavelId));
}
