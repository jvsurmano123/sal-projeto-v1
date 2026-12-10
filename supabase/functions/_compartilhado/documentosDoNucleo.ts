import {
  criarCriarRascunhoDoPan,
  criarEditarCabecasPlanejadas,
  criarEditarCelulaDoPan,
  criarPreencherComUsoAtual,
  criarPublicarCalendarioSanitario,
  criarPublicarLotacao,
  criarPublicarPan,
  criarPublicarPlanejamentoForrageiro,
  criarPublicarTratos,
  criarSalvarRascunhoDoCalendarioSanitario,
  criarSalvarRascunhoDoPlanejamentoForrageiro,
  criarSalvarRascunhoDosTratos,
  criarSalvarRecomendacaoDaLotacao,
  type ConteudoDaLotacao,
  type FazendaDaLotacao,
  type LeitorDoCadastroDoCalendarioSanitario,
  type LeitorDoCadastroDoPlanoDeTratos,
  type LeitorDeNutricao,
  type LeitorDePadroes,
  type LeitorDePadroesVigentes,
  type LeitorDePastagem,
  type LeitorDasAreasDoBalanco,
  type LeitorDoPlanoTaticoDoBalanco,
  type LeitorDeRebanho,
  type LeitorDoRebanhoAtual,
  type Relogio,
  type RepositorioDeDocumentos,
  type RepositorioDoCalendarioSanitario,
  type RepositorioDoPlanoDeTratos,
  type RepositorioDePlanejamentosForrageiros,
  type RepositorioDoPan,
} from '@central/aplicacao';
import type { TipoDoDocumentoDoNucleo } from '@central/contratos';
import { falha, sucesso, type Resultado, type UsuarioParaAutorizar } from '@central/dominio';
import type { LeitorDoUsuarioParaAutorizar } from './autenticacao.ts';
import { falhaNaFuncao, type FalhaNaFuncao } from './resposta.ts';
import type { RecalculoDoSobDemanda } from './motorDeDerivados.ts';

export type DependenciasDosDocumentosDoNucleo = {
  readonly pastagem: LeitorDePastagem;
  readonly padroes: LeitorDePadroes;
  readonly rebanho: LeitorDeRebanho;
  readonly areasIntegradas?: LeitorDasAreasDoBalanco | undefined;
  readonly planoTatico?: LeitorDoPlanoTaticoDoBalanco | undefined;
  readonly relogio: Relogio;
  readonly lotacoes: RepositorioDeDocumentos<ConteudoDaLotacao>;
  readonly planejamentos: RepositorioDePlanejamentosForrageiros;
  readonly pans: RepositorioDoPan;
  readonly nutricao: LeitorDeNutricao;
  readonly rebanhoAtual: LeitorDoRebanhoAtual;
  readonly padroesVigentes: LeitorDePadroesVigentes;
  readonly calendarios: RepositorioDoCalendarioSanitario;
  readonly cadastroDoCalendario: LeitorDoCadastroDoCalendarioSanitario;
  readonly planosDeTratos: RepositorioDoPlanoDeTratos;
  readonly cadastroDosTratos: LeitorDoCadastroDoPlanoDeTratos;
};

export type CasosDeUsoDosDocumentosDoNucleo = {
  readonly salvarRecomendacaoDaLotacao: ReturnType<typeof criarSalvarRecomendacaoDaLotacao>;
  readonly publicarLotacao: ReturnType<typeof criarPublicarLotacao>;
  readonly salvarRascunhoDoPlanejamentoForrageiro: ReturnType<typeof criarSalvarRascunhoDoPlanejamentoForrageiro>;
  readonly publicarPlanejamentoForrageiro: ReturnType<typeof criarPublicarPlanejamentoForrageiro>;
  readonly criarRascunhoDoPan: ReturnType<typeof criarCriarRascunhoDoPan>;
  readonly preencherComUsoAtual: ReturnType<typeof criarPreencherComUsoAtual>;
  readonly editarCelulaDoPan: ReturnType<typeof criarEditarCelulaDoPan>;
  readonly editarCabecasPlanejadas: ReturnType<typeof criarEditarCabecasPlanejadas>;
  readonly publicarPan: ReturnType<typeof criarPublicarPan>;
  readonly salvarRascunhoDoCalendarioSanitario: ReturnType<typeof criarSalvarRascunhoDoCalendarioSanitario>;
  readonly publicarCalendarioSanitario: ReturnType<typeof criarPublicarCalendarioSanitario>;
  readonly salvarRascunhoDosTratos: ReturnType<typeof criarSalvarRascunhoDosTratos>;
  readonly publicarTratos: ReturnType<typeof criarPublicarTratos>;
};

export type DocumentoDaFazenda = {
  readonly tipo: TipoDoDocumentoDoNucleo;
  readonly fazendaId: string;
  readonly ano: number | null;
};

export type VersaoVigenteDoDocumento = {
  readonly numero: number;
  readonly vigenteDesde: string;
  readonly publicadoPor: string | null;
  readonly temRascunho: boolean;
};

export type ServidorDosDocumentosDoNucleo = {
  readonly lerUsuarioParaAutorizar: LeitorDoUsuarioParaAutorizar;
  readonly lerFazenda: (fazendaId: string) => Promise<FazendaDaLotacao | undefined>;
  readonly lerVersaoVigente: (documento: DocumentoDaFazenda) => Promise<VersaoVigenteDoDocumento | null>;
  readonly recalcularDerivados: RecalculoDoSobDemanda;
  readonly casosDeUsoDoAutor: (autorId: string) => CasosDeUsoDosDocumentosDoNucleo;
};

function ligarCasosDeUsoDosPlanos(dependencias: DependenciasDosDocumentosDoNucleo) {
  const { relogio } = dependencias;
  const calendario = { calendarios: dependencias.calendarios, cadastro: dependencias.cadastroDoCalendario };
  const tratos = { planosDeTratos: dependencias.planosDeTratos, cadastro: dependencias.cadastroDosTratos };
  return {
    salvarRascunhoDoCalendarioSanitario: criarSalvarRascunhoDoCalendarioSanitario(calendario),
    publicarCalendarioSanitario: criarPublicarCalendarioSanitario({ ...calendario, relogio }),
    salvarRascunhoDosTratos: criarSalvarRascunhoDosTratos(tratos),
    publicarTratos: criarPublicarTratos({ ...tratos, relogio }),
  };
}

export function ligarCasosDeUsoDosDocumentosDoNucleo(
  dependencias: DependenciasDosDocumentosDoNucleo,
): CasosDeUsoDosDocumentosDoNucleo {
  const { lotacoes: documentos, planejamentos, pans, nutricao, relogio, padroesVigentes: padroes } = dependencias;
  const calculo = { pastagem: dependencias.pastagem, padroes: dependencias.padroes, rebanho: dependencias.rebanho };
  const doPlanejamento = {
    ...calculo,
    areasIntegradas: dependencias.areasIntegradas,
    planoTatico: dependencias.planoTatico,
  };
  return {
    salvarRecomendacaoDaLotacao: criarSalvarRecomendacaoDaLotacao({ ...calculo, relogio, documentos }),
    publicarLotacao: criarPublicarLotacao({ ...calculo, documentos, relogio }),
    salvarRascunhoDoPlanejamentoForrageiro: criarSalvarRascunhoDoPlanejamentoForrageiro({
      ...doPlanejamento,
      planejamentos,
    }),
    publicarPlanejamentoForrageiro: criarPublicarPlanejamentoForrageiro({ ...doPlanejamento, planejamentos, relogio }),
    criarRascunhoDoPan: criarCriarRascunhoDoPan({ pans, rebanho: dependencias.rebanhoAtual }),
    preencherComUsoAtual: criarPreencherComUsoAtual({
      pans,
      rebanho: dependencias.rebanhoAtual,
      nutricao,
      preencherComUsoAtualLigado: true,
    }),
    editarCelulaDoPan: criarEditarCelulaDoPan({ pans, nutricao }),
    editarCabecasPlanejadas: criarEditarCabecasPlanejadas({ pans }),
    publicarPan: criarPublicarPan({ pans, nutricao, padroes, relogio }),
    ...ligarCasosDeUsoDosPlanos(dependencias),
  };
}

export type PedidoNaFazenda = {
  readonly fazenda: FazendaDaLotacao;
  readonly autor: UsuarioParaAutorizar;
  readonly casosDeUso: CasosDeUsoDosDocumentosDoNucleo;
};

export async function abrirPedidoNaFazenda(
  servidor: ServidorDosDocumentosDoNucleo,
  usuarioId: string,
  fazendaId: string,
): Promise<Resultado<PedidoNaFazenda, FalhaNaFuncao>> {
  const [fazenda, autor] = await Promise.all([
    servidor.lerFazenda(fazendaId),
    servidor.lerUsuarioParaAutorizar(usuarioId),
  ]);
  if (fazenda === undefined) {
    return falha(falhaNaFuncao('sem_permissao', { codigo: 'sem_vinculo_com_a_fazenda' }));
  }
  return sucesso({ fazenda, autor, casosDeUso: servidor.casosDeUsoDoAutor(usuarioId) });
}
