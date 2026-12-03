import {
  criarAbrirDocumentoDaLotacao,
  criarAjustarParametrosDoPasto,
  criarAlterarCadastroDoPasto,
  criarCadastrarPasto,
  criarInativarPastos,
  criarConferirAjusteDoPasto,
  criarConsultarLotacao,
  criarConsultarPastos,
  criarConcluirRevisaoDaImportacao,
  criarConsultarRevisaoDaImportacao,
  criarCorrigirCategoriaDoLote,
  criarPublicarLotacao,
  criarRegistrarVedacao,
  criarSalvarRecomendacaoDaLotacao,
  criarAnoDoProximoPan,
  criarCriarRascunhoDoPan,
  criarEditarCabecasPlanejadas,
  criarEditarCelulaDoPan,
  criarPreencherComUsoAtual,
  criarPreviaDoUsoAtual,
  criarPublicarPan,
  criarResumoDoPan,
  criarAjustarPadraoDaFazenda,
  criarConsultarForrageiras,
  criarConsultarPadraoDeManejo,
  criarConsultarPadraoDeManejoDaFazenda,
  criarEditarForrageiras,
  criarEditarPadraoDeManejo,
  criarPublicarForrageiras,
  criarLerUsuarioDaSessao,
  criarPublicarPadrao,
  type Autenticador,
  type ConteudoDaLotacao,
  type LeitorDaRevisaoDaImportacao,
  type LeitorDePadroes,
  type LeitorDePadroesVigentes,
  type LeitorDoCadastroDaPastagem,
  type LeitorDoPadraoDoPasto,
  type LeitorDoUsuarioParaAutorizar,
  type LeitorDePastagem,
  type LeitorDeRebanho,
  type LeitorDeNutricao,
  type LeitorDoRebanhoAtual,
  type PedidoDoPan,
  type Relogio,
  type RegistroDaConclusaoDaRevisao,
  type RepositorioDasForrageiras,
  type RepositorioDeAjustesDaFazenda,
  type RepositorioDeCadastroDoNucleo,
  type RepositorioDeDocumentos,
  type RepositorioDoPadraoDeManejo,
  type RepositorioDoPan,
} from '@central/aplicacao';
import { criarPastosDaFazendaExemploEmMemoria } from '@central/aplicacao/testes';
import {
  calendarioDasEpocas,
  type Epoca,
  type Fuso,
  type InicioDoCalendario,
  type RecomendacaoDaLotacao,
  type UsuarioParaAutorizar,
} from '@central/dominio';

export type AdaptadoresDosPadroes = {
  readonly autenticador: Autenticador;
  readonly usuarios: LeitorDoUsuarioParaAutorizar;
  readonly padroes: RepositorioDoPadraoDeManejo;
  readonly ajustes: RepositorioDeAjustesDaFazenda;
  readonly forrageiras: RepositorioDasForrageiras;
  readonly relogio: Relogio;
};

export type AdaptadoresDaImportacao = {
  readonly revisao: LeitorDaRevisaoDaImportacao;
  readonly conclusao: RegistroDaConclusaoDaRevisao;
  readonly cadastro: RepositorioDeCadastroDoNucleo;
  readonly padroes: LeitorDoPadraoDoPasto;
};

export type AdaptadoresDaPastagem = ReturnType<typeof criarPastosDaFazendaExemploEmMemoria>;

export type AdaptadoresDaLotacao = {
  readonly fuso: Fuso;
  readonly pastagem: LeitorDePastagem;
  readonly padroes: LeitorDePadroes;
  readonly rebanho: LeitorDeRebanho;
  readonly documentos: RepositorioDeDocumentos<ConteudoDaLotacao>;
  readonly cadastro: LeitorDoCadastroDaPastagem;
};

export type PedidoDaLotacao = {
  readonly usuario: UsuarioParaAutorizar;
  readonly fazendaId: string;
};

export function ligarCasosDeUsoDaLotacao({
  relogio,
  lotacao,
}: {
  readonly relogio: Relogio;
  readonly lotacao: AdaptadoresDaLotacao;
}) {
  const { fuso, documentos } = lotacao;
  const dependencias = { ...lotacao, relogio };
  const consultar = criarConsultarLotacao(dependencias);
  const salvar = criarSalvarRecomendacaoDaLotacao(dependencias);
  const publicar = criarPublicarLotacao(dependencias);
  const abrir = criarAbrirDocumentoDaLotacao({ documentos });
  const fazendaDo = (fazendaId: string) => ({ id: fazendaId, fuso });
  return {
    consultarLotacao: ({ usuario, fazendaId, epoca }: PedidoDaLotacao & { readonly epoca: Epoca }) =>
      consultar({ usuario, fazenda: fazendaDo(fazendaId), epoca }),
    salvarRecomendacaoDaLotacao: (
      pedido: PedidoDaLotacao & {
        readonly epoca: Epoca;
        readonly recomendacao: RecomendacaoDaLotacao;
        readonly revisao: number;
      },
    ) => salvar({ ...pedido, fazenda: fazendaDo(pedido.fazendaId) }),
    publicarLotacao: ({ usuario, fazendaId }: PedidoDaLotacao) => publicar({ usuario, fazenda: fazendaDo(fazendaId) }),
    abrirDocumentoDaLotacao: ({ usuario, fazendaId }: PedidoDaLotacao) =>
      abrir({ usuario, fazenda: fazendaDo(fazendaId) }),
  };
}

export function ligarCasosDeUsoDosPastos({
  relogio,
  pastagem,
}: {
  readonly relogio: Relogio;
  readonly pastagem: AdaptadoresDaPastagem;
}) {
  const { pastagem: cadastro, padroes, rebanho, cadastroDaPastagem, padraoDoPasto, ids } = pastagem;
  const doCadastro = { pastagem: cadastro, cadastro: cadastroDaPastagem, pastos: cadastro, relogio };
  return {
    cadastrarPasto: criarCadastrarPasto({ ...doCadastro, ids }),
    alterarCadastroDoPasto: criarAlterarCadastroDoPasto(doCadastro),
    inativarPastos: criarInativarPastos({ ...doCadastro, rebanho }),
    consultarPastos: criarConsultarPastos({
      pastagem: cadastro,
      padroes,
      rebanho,
      relogio,
      cadastro: cadastroDaPastagem,
    }),
    conferirAjusteDoPasto: criarConferirAjusteDoPasto({ cadastro, padroes: padraoDoPasto }),
    ajustarParametrosDoPasto: criarAjustarParametrosDoPasto({ cadastro, padroes: padraoDoPasto, relogio }),
    registrarVedacao: criarRegistrarVedacao({ cadastro, relogio }),
  };
}

export type AdaptadoresDoPan = {
  readonly fuso: Fuso;
  readonly inicioDasEpocas: Omit<InicioDoCalendario, 'ano'>;
  readonly pans: RepositorioDoPan;
  readonly nutricao: LeitorDeNutricao;
  readonly rebanho: LeitorDoRebanhoAtual;
  readonly padroes: LeitorDePadroesVigentes;
};

export function ligarCasosDeUsoDoPan({ relogio, pan }: { readonly relogio: Relogio; readonly pan: AdaptadoresDoPan }) {
  const { fuso, pans, nutricao, rebanho, padroes } = pan;
  const publicarPan = criarPublicarPan({ pans, nutricao, padroes, relogio });
  return {
    anoDoProximoPan: criarAnoDoProximoPan({ relogio, fuso }),
    calendarioDoPan: (ano: number) => calendarioDasEpocas({ ano, ...pan.inicioDasEpocas }),
    lerSuplementosDaFazenda: nutricao.lerSuplementos,
    lerCabecasPorCategoria: rebanho.lerCabecasPorCategoria,
    criarRascunhoDoPan: criarCriarRascunhoDoPan({ pans, rebanho }),
    preencherComUsoAtual: criarPreencherComUsoAtual({ pans, rebanho, nutricao, preencherComUsoAtualLigado: true }),
    editarCelulaDoPan: criarEditarCelulaDoPan({ pans, nutricao }),
    editarCabecasPlanejadas: criarEditarCabecasPlanejadas({ pans }),
    resumoDoPan: criarResumoDoPan({ pans, nutricao }),
    previaDoUsoAtual: criarPreviaDoUsoAtual({ rebanho, nutricao }),
    publicarPan: (pedido: PedidoDoPan) => publicarPan({ ...pedido, fusoDaFazenda: fuso }),
  };
}

export function ligarCasosDeUsoDosPadroes(adaptadores: AdaptadoresDosPadroes) {
  const { autenticador, usuarios, padroes, ajustes, forrageiras, relogio } = adaptadores;
  return {
    lerUsuarioDaSessao: criarLerUsuarioDaSessao({ autenticador, usuarios }),
    consultarPadraoDeManejo: criarConsultarPadraoDeManejo({ padroes }),
    editarPadraoDeManejo: criarEditarPadraoDeManejo({ padroes }),
    publicarPadrao: criarPublicarPadrao({ padroes, relogio }),
    consultarForrageiras: criarConsultarForrageiras({ padroes, forrageiras }),
    editarForrageiras: criarEditarForrageiras({ forrageiras }),
    publicarForrageiras: criarPublicarForrageiras({ forrageiras, relogio }),
    consultarPadraoDeManejoDaFazenda: criarConsultarPadraoDeManejoDaFazenda({ padroes, ajustes }),
    ajustarPadraoDaFazenda: criarAjustarPadraoDaFazenda({ padroes, ajustes, relogio }),
  };
}

export function ligarCasosDeUsoDaImportacao({
  relogio,
  importacao,
}: {
  readonly relogio: Relogio;
  readonly importacao: AdaptadoresDaImportacao;
}) {
  const { revisao, conclusao, cadastro, padroes } = importacao;
  return {
    consultarRevisaoDaImportacao: criarConsultarRevisaoDaImportacao({ revisao }),
    concluirRevisaoDaImportacao: criarConcluirRevisaoDaImportacao({ conclusao, relogio }),
    corrigirCategoriaDoLote: criarCorrigirCategoriaDoLote({ cadastro, relogio }),
    ajustarParametrosDoPastoDaImportacao: criarAjustarParametrosDoPasto({ cadastro, padroes, relogio }),
  };
}
