import {
  criarAbrirDocumentoDaLotacao,
  criarAbrirFazendaDaCarteira,
  criarAjustarParametrosDoPasto,
  criarAlterarCadastroDoPasto,
  criarCadastrarPasto,
  criarInativarPastos,
  criarConferirAjusteDoPasto,
  criarConsultarLotacao,
  criarConsultarPastos,
  criarLerUsuarioNaFazenda,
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
  criarConfirmarConfiguracaoDoSegundoFator,
  criarConsultarCarteira,
  criarConfirmarSegundoFator,
  criarEntrarNaCentral,
  criarUsarCodigoDeReserva,
  criarVerificarAcessoACentral,
  type Autenticador,
  type ConfiancaNoAparelho,
  type ConteudoDaLotacao,
  type LeitorDaCarteira,
  type LeitorDaRevisaoDaImportacao,
  type LeitorDePadroes,
  type LeitorDePadroesVigentes,
  type LeitorDePapeisNaEquipeMaxima,
  type LeitorDoCadastroDaPastagem,
  type LeitorDoPadraoDoPasto,
  type LeitorDoUsuarioParaAutorizar,
  type LeitorDePastagem,
  type LeitorDeRebanho,
  type LeitorDeNutricao,
  type LeitorDoRebanhoAtual,
  type LeitorDeVinculosNaFazenda,
  type PedidoDoPan,
  type Relogio,
  type RegistroDaConclusaoDaRevisao,
  type RepositorioDasForrageiras,
  type RepositorioDeAjustesDaFazenda,
  type RepositorioDeCadastroDoNucleo,
  type RepositorioDeDocumentos,
  type RepositorioDoPadraoDeManejo,
  type RepositorioDoPan,
  type SegundoFator,
} from '@central/aplicacao';
import {
  criarImportacaoDaFazendaExemploEmMemoria,
  criarLotacaoDaFazendaExemploEmMemoria,
  criarPanDaFazendaExemploEmMemoria,
  type PanDaFazendaExemploEmMemoria,
  criarPastosDaFazendaExemploEmMemoria,
  criarPlanejamentoDaFazendaExemploEmMemoria,
  criarVinculosDeConsultorResponsavelEmMemoria,
} from '@central/aplicacao/testes';
import {
  calendarioDasEpocas,
  type Epoca,
  type Fuso,
  type InicioDoCalendario,
  type RecomendacaoDaLotacao,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import { criarConfiancaNoAparelho } from '../plataforma/confiancaNoAparelho';
import { criarLeitorDoUsuarioPelaCarteira } from '../plataforma/memoria/leitorDoUsuarioPelaCarteira.ts';
import { criarPadroesDaFazendaExemplo } from '../plataforma/memoria/padroesDaFazendaExemplo.ts';
import { relogioDoAparelho } from '../plataforma/relogio';
import { criarAutenticadorSupabase } from '../plataforma/supabase/autenticadorSupabase';
import { criarClienteSupabase, type ClienteSupabase } from '../plataforma/supabase/clienteSupabase';
import { criarLeitoresDoNucleoSupabase } from '../plataforma/supabase/leitoresDoNucleoSupabase';
import { criarLeitorDaCarteiraSupabase } from '../plataforma/supabase/leitorDaCarteiraSupabase.ts';
import { criarLeitorDePapeisSupabase } from '../plataforma/supabase/leitorDePapeisSupabase';
import { criarSegundoFatorSupabase } from '../plataforma/supabase/segundoFatorSupabase';
import type { Ambiente } from './ambiente';
import { ligarCasosDeUsoDoPlanejamento, type AdaptadoresDoPlanejamento } from './composicaoDoPlanejamento.ts';
import { flags, type EstadoDaFlag } from './flags';

export type AdaptadoresDaCentral = {
  readonly autenticador: Autenticador;
  readonly papeis: LeitorDePapeisNaEquipeMaxima;
  readonly segundoFator: SegundoFator;
  readonly confianca: ConfiancaNoAparelho;
  readonly relogio: Relogio;
  readonly carteira: LeitorDaCarteira;
  readonly vinculos: LeitorDeVinculosNaFazenda;
  readonly usuarios: LeitorDoUsuarioParaAutorizar;
  readonly padroes: RepositorioDoPadraoDeManejo;
  readonly ajustes: RepositorioDeAjustesDaFazenda;
  readonly forrageiras: RepositorioDasForrageiras;
  readonly lotacao: AdaptadoresDaLotacao;
  readonly pastagem: AdaptadoresDaPastagem;
  readonly pan: AdaptadoresDoPan;
  readonly importacao: AdaptadoresDaImportacao;
  readonly planejamento: AdaptadoresDoPlanejamento;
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

function ligarCasosDeUsoDaLotacao({ relogio, lotacao }: Pick<AdaptadoresDaCentral, 'relogio' | 'lotacao'>) {
  const { fuso, documentos } = lotacao;
  const dependencias = { ...lotacao, relogio };
  const consultar = criarConsultarLotacao(dependencias);
  const salvar = criarSalvarRecomendacaoDaLotacao(dependencias);
  const publicar = criarPublicarLotacao({ documentos, relogio });
  const abrir = criarAbrirDocumentoDaLotacao({ documentos });
  const fazendaDo = (fazendaId: string) => ({ id: fazendaId, fuso });
  return {
    consultarLotacao: ({ usuario, fazendaId, epoca }: PedidoDaLotacao & { readonly epoca: Epoca }) =>
      consultar({ usuario, fazenda: fazendaDo(fazendaId), epoca }),
    salvarRecomendacaoDaLotacao: (
      pedido: PedidoDaLotacao & { readonly epoca: Epoca; readonly recomendacao: RecomendacaoDaLotacao },
    ) => salvar({ ...pedido, fazenda: fazendaDo(pedido.fazendaId) }),
    publicarLotacao: ({ usuario, fazendaId }: PedidoDaLotacao) => publicar({ usuario, fazenda: fazendaDo(fazendaId) }),
    abrirDocumentoDaLotacao: ({ usuario, fazendaId }: PedidoDaLotacao) =>
      abrir({ usuario, fazenda: fazendaDo(fazendaId) }),
  };
}

function ligarCasosDeUsoDosPastos({ relogio, pastagem }: Pick<AdaptadoresDaCentral, 'relogio' | 'pastagem'>) {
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

function ligarCasosDeUsoDoPan({ relogio, pan }: Pick<AdaptadoresDaCentral, 'relogio' | 'pan'>) {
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

function ligarPadroesMaxima(adaptadores: AdaptadoresDaCentral) {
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

function ligarCasosDeUsoDaImportacao({ relogio, importacao }: Pick<AdaptadoresDaCentral, 'relogio' | 'importacao'>) {
  const { revisao, conclusao, cadastro, padroes } = importacao;
  return {
    consultarRevisaoDaImportacao: criarConsultarRevisaoDaImportacao({ revisao }),
    concluirRevisaoDaImportacao: criarConcluirRevisaoDaImportacao({ conclusao, relogio }),
    corrigirCategoriaDoLote: criarCorrigirCategoriaDoLote({ cadastro, relogio }),
    ajustarParametrosDoPastoDaImportacao: criarAjustarParametrosDoPasto({ cadastro, padroes, relogio }),
  };
}

export function ligarCasosDeUso(adaptadores: AdaptadoresDaCentral) {
  const { autenticador, papeis, segundoFator, carteira, vinculos } = adaptadores;
  return {
    entrarNaCentral: criarEntrarNaCentral({ autenticador, papeis }),
    verificarAcessoACentral: criarVerificarAcessoACentral(adaptadores),
    iniciarConfiguracaoDoSegundoFator: segundoFator.iniciarConfiguracao,
    confirmarConfiguracaoDoSegundoFator: criarConfirmarConfiguracaoDoSegundoFator({ autenticador, segundoFator }),
    gerarCodigosDeReserva: segundoFator.gerarCodigosDeReserva,
    confirmarSegundoFator: criarConfirmarSegundoFator(adaptadores),
    usarCodigoDeReserva: criarUsarCodigoDeReserva({ autenticador, segundoFator }),
    sairDaCentral: autenticador.sair,
    observarFimDaSessao: autenticador.observarFimDaSessao,
    consultarCarteira: criarConsultarCarteira({ autenticador, carteira }),
    abrirFazendaDaCarteira: criarAbrirFazendaDaCarteira({ autenticador, carteira }),
    lerUsuarioNaFazenda: criarLerUsuarioNaFazenda({ autenticador, vinculos }),
    ...ligarPadroesMaxima(adaptadores),
    ...ligarCasosDeUsoDaLotacao(adaptadores),
    ...ligarCasosDeUsoDosPastos(adaptadores),
    ...ligarCasosDeUsoDoPan(adaptadores),
    ...ligarCasosDeUsoDaImportacao(adaptadores),
    ...ligarCasosDeUsoDoPlanejamento(adaptadores.relogio, adaptadores.planejamento),
  };
}

function fazendaExemploEmMemoria() {
  const planejamento = criarPlanejamentoDaFazendaExemploEmMemoria();
  return {
    lotacao: { ...criarLotacaoDaFazendaExemploEmMemoria(), padroes: planejamento.padroes },
    planejamento,
  };
}

export type PadroesEmMemoria = ReturnType<typeof criarPadroesDaFazendaExemplo>;

export function criarPadroesEmMemoria(): PadroesEmMemoria {
  return criarPadroesDaFazendaExemplo();
}

export function ligarPadroesEmMemoria(
  papeis: LeitorDePapeisNaEquipeMaxima,
  carteira: LeitorDaCarteira,
  padroes: PadroesEmMemoria = criarPadroesEmMemoria(),
) {
  return { usuarios: criarLeitorDoUsuarioPelaCarteira({ papeis, carteira }), ...padroes };
}

function trocarPorLeitoresReais(
  exemplo: ReturnType<typeof fazendaExemploEmMemoria>,
  pan: PanDaFazendaExemploEmMemoria,
  reais: Partial<PortasDeLeituraDoNucleo>,
) {
  const { pastagem, padroes, rebanho, nutricao } = reais;
  return {
    lotacao: {
      ...exemplo.lotacao,
      pastagem: pastagem ?? exemplo.lotacao.pastagem,
      padroes: padroes ?? exemplo.lotacao.padroes,
      rebanho: rebanho ?? exemplo.lotacao.rebanho,
    },
    planejamento: {
      ...exemplo.planejamento,
      pastagem: pastagem ?? exemplo.planejamento.pastagem,
      padroes: padroes ?? exemplo.planejamento.padroes,
      rebanho: rebanho ?? exemplo.planejamento.rebanho,
    },
    pan: { ...pan, nutricao: nutricao ?? pan.nutricao },
  };
}

export function comporCasosDeUso(ambiente: Ambiente, armazenamento: Storage, nucleo: EstadoDaFlag = flags.nucleo) {
  const cliente = criarClienteSupabase(ambiente.supabase);
  const papeis = criarLeitorDePapeisSupabase(cliente);
  const carteira = criarLeitorDaCarteiraSupabase(cliente);
  return ligarCasosDeUso({
    autenticador: criarAutenticadorSupabase(cliente, armazenamento),
    papeis,
    segundoFator: criarSegundoFatorSupabase(cliente),
    confianca: criarConfiancaNoAparelho(armazenamento),
    relogio: relogioDoAparelho,
    carteira,
    vinculos: criarVinculosDeConsultorResponsavelEmMemoria(),
    ...trocarPorLeitoresReais(
      fazendaExemploEmMemoria(),
      criarPanDaFazendaExemploEmMemoria(),
      leitoresReaisDoNucleo(nucleo, cliente),
    ),
    pastagem: criarPastosDaFazendaExemploEmMemoria(),
    ...ligarPadroesEmMemoria(papeis, carteira),
    importacao: criarImportacaoDaFazendaExemploEmMemoria(),
  });
}

export type CasosDeUso = ReturnType<typeof ligarCasosDeUso>;

export type PortasDeLeituraDoNucleo = {
  readonly pastagem: LeitorDePastagem;
  readonly padroes: LeitorDePadroes;
  readonly rebanho: LeitorDeRebanho;
  readonly nutricao: LeitorDeNutricao;
};

export function escolherLeitoresDoNucleo(
  nucleo: EstadoDaFlag,
  criarReais: () => PortasDeLeituraDoNucleo,
): Partial<PortasDeLeituraDoNucleo> {
  if (nucleo === 'desligada') {
    return {};
  }
  const { pastagem, padroes, rebanho, nutricao } = criarReais();
  return { pastagem, padroes, rebanho, nutricao };
}

export function leitoresReaisDoNucleo(
  nucleo: EstadoDaFlag,
  cliente: ClienteSupabase,
): Partial<PortasDeLeituraDoNucleo> {
  return escolherLeitoresDoNucleo(nucleo, () => criarLeitoresDoNucleoSupabase(cliente));
}
