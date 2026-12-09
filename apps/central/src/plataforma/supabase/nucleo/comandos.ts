import type {
  ComandoDeAjustarParametrosDoPasto,
  ComandoDeAlterarCadastroDoPasto,
  ComandoDeCadastrarPasto,
  ComandoDeRegistrarVedacao,
  GeradorDeId,
} from '@central/aplicacao';
import {
  sucesso,
  type AjusteLocalDaFazenda,
  type CategoriaAnimal,
  type Epoca,
  type PadraoDeManejoInformado,
  type PremissaDoLote,
  type RecomendacaoDaLotacao,
  type Resultado,
  type TabelaDeForrageirasInformada,
} from '@central/dominio';
import type { ClienteSupabase } from '../clienteSupabase.ts';
import { chamarFuncao, type FalhaDoComando } from './chamarFuncao.ts';
import { criarComandosDoPan } from './comandosDoPan.ts';
import { criarComandosDaPaginaDoCliente } from '../cliente-rebanho/comandos.ts';

export type Comando<Pedido> = (pedido: Pedido) => Promise<Resultado<unknown, FalhaDoComando>>;

type NaFazenda = { readonly fazendaId: string };

type NoAno = NaFazenda & { readonly ano: number };

type Publicacao = { readonly versaoEsperada: number | null };

export type DependenciasDosComandos = { readonly cliente: ClienteSupabase; readonly ids: GeradorDeId };

function comandosDaPastagem({ cliente }: DependenciasDosComandos) {
  const salvarRecomendacaoDaLotacao: Comando<
    NaFazenda & {
      readonly epoca: Epoca;
      readonly recomendacao: RecomendacaoDaLotacao;
      readonly revisao: number;
    }
  > = ({ fazendaId, epoca, recomendacao, revisao }) =>
    chamarFuncao(cliente, 'salvar-rascunho', { tipo: 'carga_suporte', fazendaId, epoca, recomendacao, revisao });
  const publicarLotacao: Comando<NaFazenda & Publicacao> = ({ fazendaId, versaoEsperada }) =>
    chamarFuncao(cliente, 'publicar-documento', { tipo: 'carga_suporte', fazendaId, versaoEsperada });
  const salvarRascunhoDoPlanejamentoForrageiro: Comando<
    NoAno & {
      readonly premissas: ReadonlyArray<PremissaDoLote>;
      readonly recomendacao: string;
      readonly revisao: number;
    }
  > = ({ fazendaId, ano, premissas, recomendacao, revisao }) =>
    chamarFuncao(cliente, 'salvar-rascunho', {
      tipo: 'planejamento_alimentar',
      fazendaId,
      ano,
      revisao,
      recomendacao,
      premissas: premissas.map(({ loteId, curva }) => ({ loteId, curva })),
    });
  const publicarPlanejamentoForrageiro: Comando<NoAno & Publicacao> = ({ fazendaId, ano, versaoEsperada }) =>
    chamarFuncao(cliente, 'publicar-documento', { tipo: 'planejamento_alimentar', fazendaId, ano, versaoEsperada });
  return {
    salvarRecomendacaoDaLotacao,
    publicarLotacao,
    salvarRascunhoDoPlanejamentoForrageiro,
    publicarPlanejamentoForrageiro,
  };
}

function comandosDosPastos({ cliente, ids }: DependenciasDosComandos) {
  const cadastrarPasto = async ({ fazendaId, retiroId, nome, areaFormada }: ComandoDeCadastrarPasto) => {
    const pastoId = ids.gerar();
    const corpo = {
      modo: 'cadastrar',
      pastoId,
      fazendaId,
      retiroId,
      nome,
      areaFormada,
      areaCalculadaHa: null,
      valeACalculada: false,
    };
    const guardado = await chamarFuncao(cliente, 'guardar-pasto', corpo);
    return guardado.ok ? sucesso({ pastoId }) : guardado;
  };
  const alterarCadastroDoPasto: Comando<ComandoDeAlterarCadastroDoPasto> = (pedido) => {
    const { fazendaId, pastoId, retiroId, nome, areaFormada } = pedido;
    return chamarFuncao(cliente, 'guardar-pasto', {
      modo: 'alterar',
      pastoId,
      fazendaId,
      retiroId,
      nome,
      areaFormada,
      areaCalculadaHa: null,
      valeACalculada: false,
    });
  };
  const inativarPastos: Comando<NaFazenda & { readonly pastoIds: ReadonlyArray<string> }> = ({ fazendaId, pastoIds }) =>
    chamarFuncao(cliente, 'inativar-pastos', { fazendaId, pastoIds });
  const ajustarParametrosDoPasto: Comando<ComandoDeAjustarParametrosDoPasto> = (pedido) =>
    chamarFuncao(cliente, 'ajustar-pasto', {
      chave: ids.gerar(),
      fazendaId: pedido.fazendaId,
      pastoId: pedido.pastoId,
      forrageiraId: pedido.forrageiraId,
      fracaoDaAreaEfetiva: pedido.fracaoDaAreaEfetiva,
      justificativa: pedido.justificativa,
      valores: pedido.valores,
    });
  const registrarVedacao: Comando<ComandoDeRegistrarVedacao> = (pedido) => {
    const { fazendaId, pastoId, inicio, fim, motivo } = pedido;
    return chamarFuncao(cliente, 'registrar-vedacao', {
      chave: ids.gerar(),
      fazendaId,
      pastoId,
      inicio,
      fim,
      motivo,
    });
  };
  return {
    cadastrarPasto,
    alterarCadastroDoPasto,
    inativarPastos,
    ajustarParametrosDoPasto,
    ajustarParametrosDoPastoDaImportacao: ajustarParametrosDoPasto,
    registrarVedacao,
  };
}

function comandosDaImportacao({ cliente, ids }: DependenciasDosComandos) {
  const corrigirCategoriaDoLote: Comando<
    NaFazenda & { readonly loteId: string; readonly categoria: CategoriaAnimal }
  > = ({ fazendaId, loteId, categoria }) =>
    chamarFuncao(cliente, 'corrigir-categoria-lote', { chave: ids.gerar(), fazendaId, loteId, categoria });
  const concluirRevisaoDaImportacao: Comando<NaFazenda> = ({ fazendaId }) =>
    chamarFuncao(cliente, 'concluir-revisao-importacao', { fazendaId });
  return { corrigirCategoriaDoLote, concluirRevisaoDaImportacao };
}

function comandosDosPadroes({ cliente }: DependenciasDosComandos) {
  const ajustarPadraoDaFazenda: Comando<NaFazenda & { readonly ajuste: AjusteLocalDaFazenda }> = ({
    fazendaId,
    ajuste,
  }) => chamarFuncao(cliente, 'ajustar-padrao-fazenda', { fazendaId, ajuste });
  const editarPadraoDeManejo: Comando<{ readonly padrao: PadraoDeManejoInformado }> = ({ padrao }) =>
    chamarFuncao(cliente, 'editar-padrao', { padrao });
  const publicarPadrao: Comando<{ readonly fuso: string }> = ({ fuso }) =>
    chamarFuncao(cliente, 'publicar-padrao', { fuso });
  const editarForrageiras: Comando<{ readonly tabela: TabelaDeForrageirasInformada }> = ({ tabela }) =>
    chamarFuncao(cliente, 'editar-forrageiras', { tabela });
  const publicarForrageiras: Comando<{ readonly fuso: string }> = ({ fuso }) =>
    chamarFuncao(cliente, 'publicar-forrageiras', { fuso });
  return {
    ajustarPadraoDaFazenda,
    ajustarPremissasDaFazenda: ajustarPadraoDaFazenda,
    editarPadraoDeManejo,
    publicarPadrao,
    editarForrageiras,
    publicarForrageiras,
  };
}

export function criarComandosDoNucleo(dependencias: DependenciasDosComandos) {
  return {
    ...comandosDaPastagem(dependencias),
    ...comandosDosPastos(dependencias),
    ...comandosDaImportacao(dependencias),
    ...comandosDosPadroes(dependencias),
    ...criarComandosDoPan(dependencias.cliente),
    ...criarComandosDaPaginaDoCliente(dependencias.cliente),
  };
}

export type ComandosDoNucleo = ReturnType<typeof criarComandosDoNucleo>;
