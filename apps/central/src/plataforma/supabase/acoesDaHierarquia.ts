import {
  acoesVisiveisPara,
  type MembroDaHierarquia,
  type PapelDaPessoaNaFazenda,
  type PessoaNaHierarquia,
} from '@central/dominio';

export type MembroLidoDaEquipe = {
  readonly usuarioId: string;
  readonly perfil: string;
  readonly retiros: ReadonlyArray<string>;
  readonly ativo: boolean;
};

export type RetratoDaHierarquia = {
  readonly usuarioId: string;
  readonly papelDoVinculo: string | null;
  readonly equipe: ReadonlyArray<MembroLidoDaEquipe>;
};

const PAPEIS_DA_FAZENDA: ReadonlyArray<PapelDaPessoaNaFazenda> = [
  'dono_cliente',
  'admin',
  'gerente',
  'capataz',
  'vaqueiro',
  'suplementador',
  'leitura',
];

function ehPapelDaFazenda(perfil: string): perfil is PapelDaPessoaNaFazenda {
  return PAPEIS_DA_FAZENDA.some((conhecido) => conhecido === perfil);
}

function perfilDaPessoa(
  papelDoVinculo: string | null,
  propria: MembroLidoDaEquipe | undefined,
): PapelDaPessoaNaFazenda {
  if (papelDoVinculo === 'dono_cliente') return 'dono_cliente';
  return propria !== undefined && ehPapelDaFazenda(propria.perfil) ? propria.perfil : 'leitura';
}

function pessoaDoRetrato(retrato: RetratoDaHierarquia): PessoaNaHierarquia {
  const propria = retrato.equipe.find((membro) => membro.usuarioId === retrato.usuarioId);
  return {
    usuarioId: retrato.usuarioId,
    perfil: perfilDaPessoa(retrato.papelDoVinculo, propria),
    retiros: propria?.retiros ?? [],
  };
}

function membrosDoRetrato(retrato: RetratoDaHierarquia): ReadonlyArray<MembroDaHierarquia> {
  return retrato.equipe.map(({ usuarioId, retiros, ativo }) => ({ usuarioId, retiros, ativo }));
}

export function acoesDaHierarquia<Acao extends { readonly responsavelId: string }>(
  acoes: ReadonlyArray<Acao>,
  retrato: RetratoDaHierarquia,
): ReadonlyArray<Acao> {
  return acoesVisiveisPara(acoes, pessoaDoRetrato(retrato), membrosDoRetrato(retrato));
}
