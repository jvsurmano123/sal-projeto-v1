import {
  permissoesEfetivas,
  PERMISSOES_DA_FAZENDA,
  type ExcecaoDePermissao,
  type PapelDaPessoaNaFazenda,
  type PermissaoDaFazenda,
} from '@central/dominio';

export function permissoesDaPessoaNaFazenda(
  papel: PapelDaPessoaNaFazenda,
  excecoes: ReadonlyArray<ExcecaoDePermissao> = [],
): ReadonlyArray<PermissaoDaFazenda> {
  return papel === 'dono_cliente' ? PERMISSOES_DA_FAZENDA : permissoesEfetivas(papel, excecoes);
}
