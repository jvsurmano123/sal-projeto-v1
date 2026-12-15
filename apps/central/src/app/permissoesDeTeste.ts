import {
  permissoesDoDono,
  permissoesEfetivas,
  type ExcecaoDePermissao,
  type PapelDaPessoaNaFazenda,
  type PermissaoDaFazenda,
} from '@central/dominio';

export function permissoesDaPessoaNaFazenda(
  papel: PapelDaPessoaNaFazenda,
  excecoes: ReadonlyArray<ExcecaoDePermissao> = [],
): ReadonlyArray<PermissaoDaFazenda> {
  return papel === 'dono_cliente' ? permissoesDoDono(excecoes) : permissoesEfetivas(papel, excecoes);
}
