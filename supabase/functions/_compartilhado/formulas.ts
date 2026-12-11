import type {
  ComandoDeCriarSuplemento,
  ComandoDeDecidirSugestaoDoFechamento,
  ComandoDeEscolherLotes,
  ComandoDeExcluirFormula,
  ComandoDeSalvarVersao,
  FormulaLida,
  RepositorioDasFormulas,
} from '@central/aplicacao';
import { falha, sucesso, type Resultado } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from './resposta.ts';
import {
  criarCriarSuplementoDaFormula,
  criarSalvarVersaoDaFormula,
  criarEscolherLotesDaFormula,
  criarExcluirFormula,
  criarDecidirSugestaoDoFechamento,
} from '@central/aplicacao';

export type CasosDeUsoDasFormulas = {
  readonly criarSuplementoDaFormula: ReturnType<typeof criarCriarSuplementoDaFormula>;
  readonly salvarVersaoDaFormula: ReturnType<typeof criarSalvarVersaoDaFormula>;
  readonly escolherLotesDaFormula: ReturnType<typeof criarEscolherLotesDaFormula>;
  readonly excluirFormula: ReturnType<typeof criarExcluirFormula>;
  readonly decidirSugestaoDoFechamento: ReturnType<typeof criarDecidirSugestaoDoFechamento>;
};

export type ServidorDasFormulas = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly lerFormulas: (fazendaId: string) => Promise<Resultado<ReadonlyArray<FormulaLida>, FalhaNaFuncao>>;
  readonly casosDeUsoDoAutor: (autorId: string) => CasosDeUsoDasFormulas;
};

export function ligarCasosDeUsoDasFormulas(formulas: RepositorioDasFormulas): CasosDeUsoDasFormulas {
  return {
    criarSuplementoDaFormula: criarCriarSuplementoDaFormula({ formulas }),
    salvarVersaoDaFormula: criarSalvarVersaoDaFormula({ formulas }),
    escolherLotesDaFormula: criarEscolherLotesDaFormula({ formulas }),
    excluirFormula: criarExcluirFormula({ formulas }),
    decidirSugestaoDoFechamento: criarDecidirSugestaoDoFechamento({ formulas }),
  };
}

export async function abrirFormulasDaFazenda(
  servidor: ServidorDasFormulas,
  usuarioId: string,
  fazendaId: string,
): Promise<
  Resultado<
    {
      readonly autor: Awaited<ReturnType<LeitorDoUsuarioParaAutorizar>>;
      readonly casosDeUso: CasosDeUsoDasFormulas;
      readonly formulas: ReadonlyArray<FormulaLida>;
    },
    FalhaNaFuncao
  >
> {
  const [autor, lidas] = await Promise.all([
    servidor.lerUsuarioParaAutorizar(usuarioId),
    servidor.lerFormulas(fazendaId),
  ]);
  if (!lidas.ok) return falha(lidas.erro);
  return sucesso({ autor, casosDeUso: servidor.casosDeUsoDoAutor(usuarioId), formulas: lidas.valor });
}

export function mapaDeInsumosDaFormula(
  formulas: ReadonlyArray<FormulaLida>,
  suplementoId: string,
): ReadonlyMap<string, string> {
  const formula = formulas.find((candidata) => candidata.suplementoId === suplementoId);
  const ingredientes = formula?.versoes.at(-1)?.ingredientes ?? [];
  return new Map(ingredientes.map(({ nome, insumoFazendaId }) => [nome, insumoFazendaId]));
}

export function falhaDoComando(tipo: 'sem_permissao' | 'regra' | 'conflito_de_versao', codigo: string): FalhaNaFuncao {
  return falhaNaFuncao(tipo, { codigo });
}

export type ComandoDaFormula =
  | ({ readonly acao: 'criar' } & ComandoDeCriarSuplemento)
  | ({ readonly acao: 'versao' } & ComandoDeSalvarVersao)
  | ({ readonly acao: 'lotes' } & ComandoDeEscolherLotes)
  | ({ readonly acao: 'excluir' } & ComandoDeExcluirFormula)
  | ({ readonly acao: 'sugestao' } & Omit<ComandoDeDecidirSugestaoDoFechamento, 'insumoPorNome'>);
