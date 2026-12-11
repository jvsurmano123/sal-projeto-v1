import { autorizar, falha, podeExcluirSuplemento, type UsuarioParaAutorizar } from '@central/dominio';
import type { ErroDoComandoDaFormula, RepositorioDasFormulas } from '../formulas.ts';

export type ComandoDeExcluirFormula = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly suplementoId: string;
};

export type DependenciasDeExcluirFormula = { readonly formulas: RepositorioDasFormulas };

export function criarExcluirFormula({ formulas }: DependenciasDeExcluirFormula) {
  return async function excluirFormula(
    comando: ComandoDeExcluirFormula,
  ): Promise<{ readonly ok: true } | { readonly ok: false; readonly erro: ErroDoComandoDaFormula }> {
    if (!autorizar(comando.usuario, { tipo: 'editar_formula' }, { id: comando.fazendaId }).ok) {
      return falha({ codigo: 'sem_permissao' });
    }
    const lidas = await formulas.ler(comando.fazendaId);
    if (!lidas.ok) return falha({ codigo: 'falha_no_servidor' });
    const formula = lidas.valor.find((candidata) => candidata.suplementoId === comando.suplementoId);
    if (formula === undefined) {
      return falha({ codigo: 'suplemento_nao_encontrado', suplementoId: comando.suplementoId });
    }
    const podeExcluir = podeExcluirSuplemento(formula.usadoEmPanPublicado);
    if (!podeExcluir.ok) return podeExcluir;
    return formulas.excluir({ fazendaId: comando.fazendaId, suplementoId: comando.suplementoId });
  };
}
