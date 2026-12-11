import {
  autorizar,
  falha,
  validarIngredientes,
  validarSuplemento,
  type IngredienteDaVersaoDaFormula,
  type SuplementoInformado,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { ErroDoComandoDaFormula, FormulaGravada, RepositorioDasFormulas } from '../formulas.ts';

export type ComandoDeCriarSuplemento = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly suplemento: SuplementoInformado;
  readonly ingredientes: ReadonlyArray<IngredienteDaVersaoDaFormula>;
  readonly lotes: ReadonlyArray<string>;
};

export type DependenciasDeCriarSuplemento = { readonly formulas: RepositorioDasFormulas };

export function criarCriarSuplementoDaFormula({ formulas }: DependenciasDeCriarSuplemento) {
  return async function criarSuplementoDaFormula(
    comando: ComandoDeCriarSuplemento,
  ): Promise<
    | { readonly ok: true; readonly valor: FormulaGravada }
    | { readonly ok: false; readonly erro: ErroDoComandoDaFormula }
  > {
    if (!autorizar(comando.usuario, { tipo: 'editar_formula' }, { id: comando.fazendaId }).ok) {
      return falha({ codigo: 'sem_permissao' });
    }
    const suplemento = validarSuplemento(comando.suplemento);
    if (!suplemento.ok) return suplemento;
    const ingredientes = validarIngredientes(comando.ingredientes);
    if (!ingredientes.ok) return ingredientes;
    if (comando.lotes.length === 0) return falha({ codigo: 'sem_lotes' });
    return formulas.criar({
      fazendaId: comando.fazendaId,
      suplemento: suplemento.valor,
      ingredientes: ingredientes.valor,
      lotes: comando.lotes,
      versaoEsperada: 1,
    });
  };
}
