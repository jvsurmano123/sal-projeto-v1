import { esquemaDeSalvarFormula, type FormulaGravada, type SalvarFormula } from '@central/contratos';
import type { ErroDoComandoDaFormula, FormulaLida } from '@central/aplicacao';
import { falha, sucesso, type UsuarioParaAutorizar } from '@central/dominio';
import type { CasosDeUsoDasFormulas } from '../_compartilhado/formulas.ts';
import {
  abrirFormulasDaFazenda,
  mapaDeInsumosDaFormula,
  type ServidorDasFormulas,
} from '../_compartilhado/formulas.ts';
import type { DefinicaoDaFuncao } from '../_compartilhado/manipulador.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from '../_compartilhado/resposta.ts';

const ERROS_DE_REGRA = new Set([
  'nome_do_suplemento_vazio',
  'tipo_de_suplemento_invalido',
  'consumo_de_referencia_invalido',
  'formula_sem_ingredientes',
  'inclusao_fora_da_faixa',
  'insumo_repetido',
  'inclusao_da_formula_nao_soma_um',
  'insumo_desconhecido',
  'insumo_fora_da_formula',
  'suplemento_usado_em_pan_publicado',
  'suplemento_nao_encontrado',
  'sem_lotes',
]);

type ResultadoDaAcao =
  { readonly ok: true; readonly valor: FormulaGravada } | { readonly ok: false; readonly erro: ErroDoComandoDaFormula };

type Contexto = {
  readonly autor: UsuarioParaAutorizar;
  readonly casosDeUso: CasosDeUsoDasFormulas;
  readonly formulas: ReadonlyArray<FormulaLida>;
};

type PedidoDe<A extends SalvarFormula['acao']> = Extract<SalvarFormula, { acao: A }>;

function falhaDoErro(erro: ErroDoComandoDaFormula): FalhaNaFuncao {
  if (erro.codigo === 'sem_permissao') return falhaNaFuncao('sem_permissao', { codigo: erro.codigo });
  if (erro.codigo === 'versao_fora_de_ordem') return falhaNaFuncao('conflito_de_versao', { codigo: erro.codigo });
  if (ERROS_DE_REGRA.has(erro.codigo)) return falhaNaFuncao('regra', { codigo: erro.codigo });
  return falhaNaFuncao('defeito', { codigo: 'defeito_interno' });
}

function criarSuplemento(pedido: PedidoDe<'criar'>, { autor, casosDeUso }: Contexto): Promise<ResultadoDaAcao> {
  return casosDeUso.criarSuplementoDaFormula({
    usuario: autor,
    fazendaId: pedido.fazendaId,
    suplemento: pedido.suplemento,
    ingredientes: pedido.ingredientes,
    lotes: pedido.lotes,
  });
}

function salvarVersao(pedido: PedidoDe<'versao'>, { autor, casosDeUso }: Contexto): Promise<ResultadoDaAcao> {
  return casosDeUso.salvarVersaoDaFormula({
    usuario: autor,
    fazendaId: pedido.fazendaId,
    suplementoId: pedido.suplementoId,
    ingredientes: pedido.ingredientes,
    motivo: pedido.motivo,
    versaoEsperada: pedido.versaoEsperada,
  });
}

function escolherLotes(pedido: PedidoDe<'lotes'>, { autor, casosDeUso }: Contexto): Promise<ResultadoDaAcao> {
  return casosDeUso.escolherLotesDaFormula({
    usuario: autor,
    fazendaId: pedido.fazendaId,
    suplementoId: pedido.suplementoId,
    lotes: pedido.lotes,
  });
}

function excluirFormula(pedido: PedidoDe<'excluir'>, { autor, casosDeUso }: Contexto): Promise<ResultadoDaAcao> {
  return casosDeUso
    .excluirFormula({ usuario: autor, fazendaId: pedido.fazendaId, suplementoId: pedido.suplementoId })
    .then((resultado) => (resultado.ok ? sucesso({ suplementoId: null, versao: 0 }) : resultado));
}

function decidirSugestao(
  pedido: PedidoDe<'sugestao'>,
  { autor, casosDeUso, formulas }: Contexto,
): Promise<ResultadoDaAcao> {
  return casosDeUso
    .decidirSugestaoDoFechamento({
      usuario: autor,
      fazendaId: pedido.fazendaId,
      suplementoId: pedido.suplementoId,
      decisao: pedido.decisao,
      versaoEsperada: pedido.versaoEsperada,
      sugestao: pedido.sugestao,
      insumoPorNome: mapaDeInsumosDaFormula(formulas, pedido.suplementoId),
    })
    .then((resultado) =>
      resultado.ok
        ? sucesso({
            suplementoId: resultado.valor.versao === null ? null : pedido.suplementoId,
            versao: resultado.valor.versao ?? 0,
          })
        : resultado,
    );
}

function executarAcao(pedido: SalvarFormula, contexto: Contexto): Promise<ResultadoDaAcao> {
  switch (pedido.acao) {
    case 'criar':
      return criarSuplemento(pedido, contexto);
    case 'versao':
      return salvarVersao(pedido, contexto);
    case 'lotes':
      return escolherLotes(pedido, contexto);
    case 'excluir':
      return excluirFormula(pedido, contexto);
    case 'sugestao':
      return decidirSugestao(pedido, contexto);
  }
}

export function definirSalvarFormula(servidor: ServidorDasFormulas): DefinicaoDaFuncao<SalvarFormula, FormulaGravada> {
  return {
    nome: 'salvar-formula',
    entrada: esquemaDeSalvarFormula,
    executar: async (pedido, { usuario, log }) => {
      const aberto = await abrirFormulasDaFazenda(servidor, usuario.id, pedido.fazendaId);
      if (!aberto.ok) return aberto;
      const resultado = await executarAcao(pedido, aberto.valor);
      if (!resultado.ok) return falha(falhaDoErro(resultado.erro));
      log.com({ fazendaId: pedido.fazendaId }).informar(`fórmula ${pedido.acao} gravada`);
      return resultado;
    },
  };
}

export type { FormulaGravada };
