import {
  criarAbrirFazendaDaCarteira,
  type AdaptadoresDoAcesso,
  criarLerFazendasDaPessoa,
  criarLerUsuarioNaFazenda,
  criarConfirmarConfiguracaoDoSegundoFator,
  criarConsultarCarteira,
  criarConfirmarSegundoFator,
  criarEntrarNaCentral,
  criarAbrirPedidoDeConexao,
  criarUsarCodigoDeReserva,
  criarVerificarAcessoACentral,
  type Autenticador,
  type CanalDaEntrega,
  type GeradorDeId,
  type ConfiancaNoAparelho,
  type LeitorDaCarteira,
  type LeitorDasFazendasDaPessoa,
  type LeitorDePapeisNaEquipeMaxima,
  type LeitorDoUsuarioParaAutorizar,
  type LeitorDeVinculosNaFazenda,
  type PadroesDocumentaisNaCentral,
  type PaginaDoCliente,
  type Relogio,
  type RepositorioDasForrageiras,
  type RepositorioDeAjustesDaFazenda,
  type RepositorioDoPadraoDeManejo,
  type SegundoFator,
  type ServidorDoCampo,
} from '@central/aplicacao';
import { criarCampoGuardadoDaSessao } from '../plataforma/campo/campoGuardadoDaSessao.ts';
import { idDoAparelho } from '../plataforma/campo/idDoAparelho.ts';
import { segredoDoAparelho } from '../plataforma/campo/segredoDoAparelho.ts';
import { criarServidorDoCampoSupabase } from '../plataforma/campo/servidorDoCampoSupabase.ts';
import { criarConfiancaNoAparelho } from '../plataforma/confiancaNoAparelho';
import { comporAvisoNoAparelho, ligarSaidaDaCentral } from '../plataforma/push/composicaoDoPush.ts';
import {
  ajudaIndisponivel,
  exemplosIndisponiveis,
  linksDaEntregaIndisponiveis,
  padroesDeTabelaIndisponiveis,
  paginaDoClienteIndisponivel,
  relatorioDaVisitaIndisponivel,
  reportarProblemaIndisponivel,
  sociosDoClienteIndisponiveis,
  suporteIndisponivel,
} from '../plataforma/indisponivel/index.ts';
import { criarReportarProblemaNoNavegador } from '../plataforma/reportarProblemaNoNavegador.ts';
import { criarConsultorSupabase } from '../plataforma/supabase/consultorSupabase.ts';
import { criarLeitorDaAjudaSupabase } from '../plataforma/supabase/leitorDaAjudaSupabase.ts';
import { criarPadroesDeTabelaSupabase } from '../plataforma/supabase/padroesDeTabelaSupabase.ts';
import { criarSuporteSupabase } from '../plataforma/supabase/leitorDoSuporteSupabase.ts';
import type { ConsultorReal } from './composicaoDoConsultor.ts';
import { relogioDoAparelho } from '../plataforma/relogio';
import { criarAcessoSupabase } from '../plataforma/supabase/acessoSupabase.ts';
import { criarAutenticadorSupabase } from '../plataforma/supabase/autenticadorSupabase';
import { clienteSupabaseCompartilhado } from '../plataforma/supabase/clienteSupabase';
import { geradorDeIdDoAparelho } from '../plataforma/ids.ts';
import type { ExemplosDaCentral } from './tiposDaComposicao.ts';
import { criarAdaptadoresDaGestaoSupabase } from '../plataforma/supabase/gestaoSupabase.ts';
import { criarPadroesDocumentaisSupabase } from '../plataforma/supabase/padroesDocumentaisSupabase.ts';
import {
  criarLeitorDaGestaoRegionalSupabase,
  type LeitoresDaGestaoRegional,
} from '../plataforma/supabase/leitorDaGestaoRegionalSupabase.ts';
import { criarLeitorDaRegiaoSupabase } from '../plataforma/supabase/leitorDaRegiaoSupabase.ts';
import { criarLeitorDaFazendaDoDonoSupabase } from '../plataforma/supabase/fazendaDoDono/leitorDaFazendaDoDonoSupabase.ts';
import { criarLinksDaEntregaSupabase } from '../plataforma/supabase/linkDaEntregaSupabase.ts';
import { criarEntregaDoRelatorioSupabase } from '../plataforma/supabase/relatorioDaVisitaSupabase.ts';
import type { EntregaDoRelatorioDaVisita, LinksDaEntrega } from '../funcionalidades/entrega/portas.ts';
import type { LigacaoDosSocios } from '../funcionalidades/cliente-cadastro/portas.ts';
import { criarSociosDoClienteSupabase } from '../plataforma/supabase/sociosDoClienteSupabase.ts';
import type { ExemplosDaFazenda } from '../funcionalidades/fazenda-do-dono/portas.ts';
import { criarLeitorDasFazendasDaPessoaSupabase } from '../plataforma/supabase/leitorDasFazendasDaPessoaSupabase.ts';
import { criarCanalDaEntregaSupabase } from '../plataforma/supabase/canalDaEntregaSupabase.ts';
import { criarLeitorDaCarteiraSupabase } from '../plataforma/supabase/leitorDaCarteiraSupabase.ts';
import { criarLeitorDePapeisSupabase } from '../plataforma/supabase/leitorDePapeisSupabase';
import { criarSegundoFatorSupabase } from '../plataforma/supabase/segundoFatorSupabase';
import type { ExemplosDaGestao } from '../funcionalidades/gestao-regional/portas.ts';
import { criarComandosDaPaginaDoCliente } from '../plataforma/supabase/cliente-rebanho/comandos.ts';
import { comandosDoClienteDisponiveis } from '../plataforma/supabase/cliente-rebanho/comandosIndisponiveis.ts';
import type { Ambiente } from './ambiente';
import { ligarCasosDeUsoDoPlanejamento, type AdaptadoresDoPlanejamento } from './composicaoDoPlanejamento.ts';
import { ligarEstoqueDoEscritorio } from './composicaoDoEstoque.ts';
import { criarNucleoReal, type TrocarComandos } from '../plataforma/supabase/nucleo/nucleoReal.ts';
import { paginaComLeitoresReais } from '../plataforma/supabase/nucleo/paginaComLeitoresReais.ts';
import { ligarCasosDeUsoDaGestao, type AdaptadoresDaGestao } from './composicaoDaGestao.ts';
import {
  ligarCasosDeUsoDaImportacao,
  ligarCasosDeUsoDaLotacao,
  ligarCasosDeUsoDoPan,
  ligarCasosDeUsoDosPadroes,
  ligarCasosDeUsoDosPastos,
  type AdaptadoresDaImportacao,
  type AdaptadoresDaLotacao,
  type AdaptadoresDaPastagem,
  type AdaptadoresDoPan,
} from './composicaoDoNucleo.ts';

export type { ExemplosDaCentral } from './tiposDaComposicao.ts';

export type AdaptadoresDaCentral = {
  readonly autenticador: Autenticador;
  readonly papeis: LeitorDePapeisNaEquipeMaxima;
  readonly segundoFator: SegundoFator;
  readonly confianca: ConfiancaNoAparelho;
  readonly relogio: Relogio;
  readonly carteira: LeitorDaCarteira;
  readonly fazendasDaPessoa: LeitorDasFazendasDaPessoa;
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
  readonly entregas: CanalDaEntrega;
  readonly ids: GeradorDeId;
  readonly paginaDoCliente: PaginaDoCliente;
  readonly comandosDoCliente?: ReturnType<typeof criarComandosDaPaginaDoCliente>;
  readonly servidorDoCampo?: ServidorDoCampo;
  readonly gestao: AdaptadoresDaGestao;
  readonly acesso: AdaptadoresDoAcesso;
  readonly padroesDocumentais: PadroesDocumentaisNaCentral;
  readonly regiao?: LeitoresDaRegiao;
  readonly consultor: ConsultorReal;
  readonly fazendaDoDono?: Partial<ExemplosDaFazenda>;
  readonly linksDaEntrega?: LinksDaEntrega;
  readonly relatorioDaVisita?: EntregaDoRelatorioDaVisita;
  readonly sociosDoCliente?: LigacaoDosSocios;
  readonly exemplos: ExemplosDaCentral;
  readonly padroesDeTabela?: typeof padroesDeTabelaIndisponiveis;
  readonly ajuda?: typeof ajudaIndisponivel;
  readonly suporte?: typeof suporteIndisponivel;
  readonly reportarProblema?: ReturnType<typeof criarReportarProblemaNoNavegador>;
  readonly avisoNoAparelho?: ReturnType<typeof comporAvisoNoAparelho>;
  readonly campoGuardado?: () => Promise<boolean>;
};

export type LeitoresDaRegiao = Partial<
  Pick<ExemplosDaGestao, 'lerEquipe' | 'lerCarteiraDaRegiao' | 'lerPessoasDaEquipeMaxima'> & LeitoresDaGestaoRegional
>;

export function ligarCasosDeUso(adaptadores: AdaptadoresDaCentral) {
  const { autenticador, papeis, segundoFator, carteira, vinculos, entregas, ids } = adaptadores;
  return {
    entrarNaCentral: criarEntrarNaCentral({ autenticador, papeis }),
    verificarAcessoACentral: criarVerificarAcessoACentral(adaptadores),
    temCampoGuardado: adaptadores.campoGuardado ?? (() => Promise.resolve(false)),
    iniciarConfiguracaoDoSegundoFator: segundoFator.iniciarConfiguracao,
    confirmarConfiguracaoDoSegundoFator: criarConfirmarConfiguracaoDoSegundoFator({ autenticador, segundoFator }),
    gerarCodigosDeReserva: segundoFator.gerarCodigosDeReserva,
    confirmarSegundoFator: criarConfirmarSegundoFator(adaptadores),
    usarCodigoDeReserva: criarUsarCodigoDeReserva({ autenticador, segundoFator }),
    acesso: adaptadores.acesso,
    abrirPedidoDeConexao: criarAbrirPedidoDeConexao(adaptadores.acesso),
    agora: () => adaptadores.relogio.agora(),
    ...ligarSaidaDaCentral(autenticador, adaptadores.avisoNoAparelho),
    observarFimDaSessao: autenticador.observarFimDaSessao,
    consultarCarteira: criarConsultarCarteira({ autenticador, carteira }),
    abrirFazendaDaCarteira: criarAbrirFazendaDaCarteira({ autenticador, carteira }),
    lerFazendasDaPessoa: criarLerFazendasDaPessoa(adaptadores),
    lerUsuarioNaFazenda: criarLerUsuarioNaFazenda({ autenticador, vinculos }),
    ...ligarCasosDeUsoDaGestao(adaptadores),
    padroesDocumentais: adaptadores.padroesDocumentais,
    exemplos: {
      ...adaptadores.exemplos,
      gestao: { ...adaptadores.exemplos.gestao, ...adaptadores.regiao },
      consultor: { ...adaptadores.exemplos.consultor, ...adaptadores.consultor.leitores },
      fazenda: { ...adaptadores.exemplos.fazenda, ...adaptadores.fazendaDoDono },
    },
    consultor: adaptadores.consultor.comandos,
    ...ligarCasosDeUsoDosPadroes(adaptadores),
    ...ligarCasosDeUsoDaLotacao(adaptadores),
    ...ligarCasosDeUsoDosPastos(adaptadores),
    ...ligarCasosDeUsoDoPan(adaptadores),
    ...ligarCasosDeUsoDaImportacao(adaptadores),
    ...ligarCasosDeUsoDoPlanejamento(adaptadores.relogio, adaptadores.planejamento),
    resumirParaEntrega: entregas.resumir,
    verPreviaDaEntrega: entregas.verPrevia,
    entregarDocumento: entregas.entregar,
    baixarEntrega: entregas.baixar,
    novaChaveDeEntrega: ids.gerar,
    linksDaEntrega: adaptadores.linksDaEntrega ?? linksDaEntregaIndisponiveis,
    relatorioDaVisita: adaptadores.relatorioDaVisita ?? relatorioDaVisitaIndisponivel,
    sociosDoCliente: adaptadores.sociosDoCliente ?? sociosDoClienteIndisponiveis,
    padroesDeTabela: adaptadores.padroesDeTabela ?? padroesDeTabelaIndisponiveis,
    ajuda: adaptadores.ajuda ?? ajudaIndisponivel,
    suporte: adaptadores.suporte ?? suporteIndisponivel,
    reportarProblema: { ...(adaptadores.reportarProblema ?? reportarProblemaIndisponivel), novoId: ids.gerar },
    paginaDoCliente: adaptadores.paginaDoCliente,
    ...comandosDoClienteDisponiveis(adaptadores.comandosDoCliente),
    ...ligarEstoqueDoEscritorio(adaptadores),
  };
}

export function comporCasosDeUso(ambiente: Ambiente, armazenamento: Storage): CasosDeUso {
  const cliente = clienteSupabaseCompartilhado(ambiente.supabase);
  const papeis = criarLeitorDePapeisSupabase(cliente);
  const carteira = criarLeitorDaCarteiraSupabase(cliente);
  const real = criarNucleoReal(cliente);
  const casosDeUso = ligarCasosDeUso({
    autenticador: criarAutenticadorSupabase(cliente, armazenamento),
    papeis,
    segundoFator: criarSegundoFatorSupabase(cliente),
    confianca: criarConfiancaNoAparelho(armazenamento),
    relogio: relogioDoAparelho,
    carteira,
    fazendasDaPessoa: criarLeitorDasFazendasDaPessoaSupabase(cliente),
    ...real.adaptadores,
    entregas: { ...criarCanalDaEntregaSupabase(cliente), resumir: real.resumir },
    ids: geradorDeIdDoAparelho,
    paginaDoCliente: paginaComLeitoresReais(paginaDoClienteIndisponivel, real.paginaDoCliente),
    comandosDoCliente: criarComandosDaPaginaDoCliente(cliente),
    servidorDoCampo: criarServidorDoCampoSupabase(
      cliente,
      idDoAparelho(armazenamento),
      segredoDoAparelho(armazenamento),
    ),
    gestao: criarAdaptadoresDaGestaoSupabase(cliente, relogioDoAparelho),
    acesso: criarAcessoSupabase(cliente, idDoAparelho(armazenamento)),
    padroesDocumentais: criarPadroesDocumentaisSupabase(cliente),
    regiao: {
      ...criarLeitorDaRegiaoSupabase(cliente, relogioDoAparelho),
      ...criarLeitorDaGestaoRegionalSupabase(cliente, relogioDoAparelho),
    },
    consultor: criarConsultorSupabase(cliente, relogioDoAparelho),
    fazendaDoDono: criarLeitorDaFazendaDoDonoSupabase(cliente, relogioDoAparelho, ambiente.supabase.url),
    linksDaEntrega: criarLinksDaEntregaSupabase(cliente, ambiente.supabase.url),
    relatorioDaVisita: criarEntregaDoRelatorioSupabase(cliente),
    sociosDoCliente: criarSociosDoClienteSupabase(cliente),
    exemplos: exemplosIndisponiveis,
    padroesDeTabela: criarPadroesDeTabelaSupabase(cliente),
    ajuda: criarLeitorDaAjudaSupabase(cliente),
    suporte: criarSuporteSupabase(cliente),
    reportarProblema: criarReportarProblemaNoNavegador(cliente, window, ambiente.rastreio?.versao ?? 'local'),
    avisoNoAparelho: comporAvisoNoAparelho(cliente, ambiente),
    campoGuardado: criarCampoGuardadoDaSessao(armazenamento),
  });
  return { ...casosDeUso, ...real.comandos };
}

export type CasosDeUso = TrocarComandos<ReturnType<typeof ligarCasosDeUso>>;

export { comporCampoComOAvisoNoAparelho as comporCampo } from '../plataforma/push/composicaoDoPush.ts';

export { comporRastreio } from '../plataforma/rastreio/comporRastreio.ts';

export { paginaComLeitoresReais };
