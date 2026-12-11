import {
  autorizar,
  falha,
  validarIngredientes,
  type IngredienteDaVersaoDaFormula,
  type MotivoDaVersaoDaFormula,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { ErroDoComandoDaFormula, FormulaGravada, RepositorioDasFormulas } from '../formulas.ts';

export type ComandoDeSalvarVersao = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly suplementoId: string;
  readonly ingredientes: ReadonlyArray<IngredienteDaVersaoDaFormula>;
  readonly motivo: MotivoDaVersaoDaFormula;
  readonly versaoEsperada: number;
};

export type DependenciasDeSalvarVersao = { readonly formulas: RepositorioDasFormulas };

export function criarSalvarVersaoDaFormula({ formulas }: DependenciasDeSalvarVersao) {
  return async function salvarVersaoDaFormula(
    comando: ComandoDeSalvarVersao,
  ): Promise<
    | { readonly ok: true; readonly valor: FormulaGravada }
    | { readonly ok: false; readonly erro: ErroDoComandoDaFormula }
  > {
    if (!autorizar(comando.usuario, { tipo: 'editar_formula' }, { id: comando.fazendaId }).ok) {
      return falha({ codigo: 'sem_permissao' });
    }
    const ingredientes = validarIngredientes(comando.ingredientes);
    if (!ingredientes.ok) return ingredientes;
    return formulas.salvarVersao({
      fazendaId: comando.fazendaId,
      suplementoId: comando.suplementoId,
      ingredientes: ingredientes.valor,
      motivo: comando.motivo,
      versaoEsperada: comando.versaoEsperada,
    });
  };
}
