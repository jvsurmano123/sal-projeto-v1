import {
  autorizar,
  falha,
  ingredientesDaSugestao,
  sucesso,
  type SugestaoDeAjusteDoConsumo,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import type { ErroDoComandoDaFormula, FormulaGravada, RepositorioDasFormulas } from '../formulas.ts';

export type ComandoDeDecidirSugestaoDoFechamento = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
  readonly suplementoId: string;
  readonly decisao: 'aceita' | 'recusada';
  readonly versaoEsperada: number;
  readonly sugestao: SugestaoDeAjusteDoConsumo;
  readonly insumoPorNome: ReadonlyMap<string, string>;
};

export type DependenciasDeDecidirSugestao = { readonly formulas: RepositorioDasFormulas };

export type ResultadoDaSugestao = { readonly aceita: 'sim' | 'nao'; readonly versao: number | null };

export function criarDecidirSugestaoDoFechamento({ formulas }: DependenciasDeDecidirSugestao) {
  return async function decidirSugestaoDoFechamento(
    comando: ComandoDeDecidirSugestaoDoFechamento,
  ): Promise<
    | { readonly ok: true; readonly valor: ResultadoDaSugestao }
    | { readonly ok: false; readonly erro: ErroDoComandoDaFormula }
  > {
    if (!autorizar(comando.usuario, { tipo: 'editar_formula' }, { id: comando.fazendaId }).ok) {
      return falha({ codigo: 'sem_permissao' });
    }
    if (comando.decisao === 'recusada') return sucesso({ aceita: 'nao', versao: null });
    const ingredientes = ingredientesDaSugestao(comando.sugestao.ingredientes, comando.insumoPorNome);
    if (!ingredientes.ok) return ingredientes;
    const gravada: Awaited<ReturnType<RepositorioDasFormulas['salvarVersao']>> = await formulas.salvarVersao({
      fazendaId: comando.fazendaId,
      suplementoId: comando.suplementoId,
      ingredientes: ingredientes.valor,
      motivo: 'ajuste_fechamento',
      versaoEsperada: comando.versaoEsperada,
    });
    if (!gravada.ok) return gravada;
    const valor: FormulaGravada = gravada.valor;
    return sucesso({ aceita: 'sim', versao: valor.versao });
  };
}
