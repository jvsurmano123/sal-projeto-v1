import { autorizar, falha, type UsuarioParaAutorizar } from '@central/dominio';
import type { ErroDoComandoDaFormula, FormulaGravada, RepositorioDasFormulas } from '../formulas.ts';

export type ComandoDeEscolherLotes = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly suplementoId: string;
  readonly lotes: ReadonlyArray<string>;
};

export type DependenciasDeEscolherLotes = { readonly formulas: RepositorioDasFormulas };

export function criarEscolherLotesDaFormula({ formulas }: DependenciasDeEscolherLotes) {
  return async function escolherLotesDaFormula(
    comando: ComandoDeEscolherLotes,
  ): Promise<
    | { readonly ok: true; readonly valor: FormulaGravada }
    | { readonly ok: false; readonly erro: ErroDoComandoDaFormula }
  > {
    if (!autorizar(comando.usuario, { tipo: 'editar_formula' }, { id: comando.fazendaId }).ok) {
      return falha({ codigo: 'sem_permissao' });
    }
    if (comando.lotes.length === 0) return falha({ codigo: 'sem_lotes' });
    return formulas.escolherLotes({
      fazendaId: comando.fazendaId,
      suplementoId: comando.suplementoId,
      lotes: comando.lotes,
    });
  };
}
