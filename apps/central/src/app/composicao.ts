import {
  criarAbrirFazendaDaCarteira,
  type AdaptadoresDoAcesso,
  criarLerFazendasDaPessoa,
  criarLerUsuarioNaFazenda,
  criarConfirmarConfiguracaoDoSegundoFator,
  criarConsultarCarteira,
  criarConfirmarSegundoFator,
  criarEntrarNaCentral,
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
} from '@central/aplicacao';
import {
  criarImportacaoDaFazendaExemploEmMemoria,
  criarLotacaoDaFazendaExemploEmMemoria,
  criarPanDaFazendaExemploEmMemoria,
  criarPastosDaFazendaExemploEmMemoria,
  criarPlanejamentoDaFazendaExemploEmMemoria,
  criarVinculosDeConsultorResponsavelEmMemoria,
} from '@central/aplicacao/testes';
import { comporCampoNoAparelho } from '../plataforma/campo/composicaoDoCampo.ts';
import { criarConfiancaNoAparelho } from '../plataforma/confiancaNoAparelho';
import { criarLeitorDoUsuarioPelaCarteira } from '../plataforma/memoria/leitorDoUsuarioPelaCarteira.ts';
import { criarPadroesDaFazendaExemplo } from '../plataforma/memoria/padroesDaFazendaExemplo.ts';
import { paginaDoClienteDeExemplo } from '../plataforma/exemplo';
import { comandosDoConsultorDeExemplo, exemplosDaCentral } from '../plataforma/memoria/exemplos/index.ts';
import { criarConsultorSupabase } from '../plataforma/supabase/consultorSupabase.ts';
import { escolherConsultor, type ConsultorReal } from './composicaoDoConsultor.ts';
import { relogioDoAparelho } from '../plataforma/relogio';
import { criarAcessoSupabase } from '../plataforma/supabase/acessoSupabase.ts';
import { criarAutenticadorSupabase } from '../plataforma/supabase/autenticadorSupabase';
import { clienteSupabaseCompartilhado } from '../plataforma/supabase/clienteSupabase';
import { geradorDeIdDoAparelho } from '../plataforma/ids.ts';
import { resumirComFazendaExemplo } from '../plataforma/memoria/resumoDaFazendaExemplo.ts';
import { criarAdaptadoresDaGestaoSupabase } from '../plataforma/supabase/gestaoSupabase.ts';
import { criarPadroesDocumentaisSupabase } from '../plataforma/supabase/padroesDocumentaisSupabase.ts';
import {
  criarLeitorDaGestaoRegionalSupabase,
  type LeitoresDaGestaoRegional,
} from '../plataforma/supabase/leitorDaGestaoRegionalSupabase.ts';
import { criarLeitorDaRegiaoSupabase } from '../plataforma/supabase/leitorDaRegiaoSupabase.ts';
import { fazendaDoDonoReal, type LeitoresDaFazendaDoDono } from '../plataforma/supabase/fazendaDoDono';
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
import {
  nucleoReal,
  type LeitoresReaisDaPagina,
  type TrocarComandos,
} from '../plataforma/supabase/nucleo/nucleoReal.ts';
import { ligarCasosDeUsoDaGestao, type AdaptadoresDaGestao } from './composicaoDaGestao.ts';
import { flags, type EstadoDaFlag } from './flags';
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
  readonly gestao: AdaptadoresDaGestao;
  readonly acesso: AdaptadoresDoAcesso;
  readonly padroesDocumentais: PadroesDocumentaisNaCentral;
  readonly regiao?: LeitoresDaRegiao;
  readonly consultor?: ConsultorReal;
  readonly fazendaDoDono?: LeitoresDaFazendaDoDono;
};

export type LeitoresDaRegiao = Partial<
  Pick<ExemplosDaGestao, 'lerEquipe' | 'lerCarteiraDaRegiao'> & LeitoresDaGestaoRegional
>;

export function ligarCasosDeUso(adaptadores: AdaptadoresDaCentral) {
  const { autenticador, papeis, segundoFator, carteira, vinculos, entregas, ids } = adaptadores;
  return {
    entrarNaCentral: criarEntrarNaCentral({ autenticador, papeis }),
    verificarAcessoACentral: criarVerificarAcessoACentral(adaptadores),
    iniciarConfiguracaoDoSegundoFator: segundoFator.iniciarConfiguracao,
    confirmarConfiguracaoDoSegundoFator: criarConfirmarConfiguracaoDoSegundoFator({ autenticador, segundoFator }),
    gerarCodigosDeReserva: segundoFator.gerarCodigosDeReserva,
    confirmarSegundoFator: criarConfirmarSegundoFator(adaptadores),
    usarCodigoDeReserva: criarUsarCodigoDeReserva({ autenticador, segundoFator }),
    acesso: adaptadores.acesso,
    sairDaCentral: autenticador.sair,
    observarFimDaSessao: autenticador.observarFimDaSessao,
    consultarCarteira: criarConsultarCarteira({ autenticador, carteira }),
    abrirFazendaDaCarteira: criarAbrirFazendaDaCarteira({ autenticador, carteira }),
    lerFazendasDaPessoa: criarLerFazendasDaPessoa(adaptadores),
    lerUsuarioNaFazenda: criarLerUsuarioNaFazenda({ autenticador, vinculos }),
    ...ligarCasosDeUsoDaGestao(adaptadores),
    padroesDocumentais: adaptadores.padroesDocumentais,
    exemplos: {
      ...exemplosDaCentral,
      gestao: { ...exemplosDaCentral.gestao, ...adaptadores.regiao },
      consultor: { ...exemplosDaCentral.consultor, ...adaptadores.consultor?.leitores },
      fazenda: { ...exemplosDaCentral.fazenda, ...adaptadores.fazendaDoDono },
    },
    consultor: adaptadores.consultor?.comandos ?? comandosDoConsultorDeExemplo,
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
    paginaDoCliente: adaptadores.paginaDoCliente,
    ...comandosDoClienteDisponiveis(adaptadores.comandosDoCliente),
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

export { paginaDoClienteDeExemplo };

function adaptadoresEmMemoria(papeis: LeitorDePapeisNaEquipeMaxima, carteira: LeitorDaCarteira) {
  return {
    vinculos: criarVinculosDeConsultorResponsavelEmMemoria(),
    ...fazendaExemploEmMemoria(),
    pan: criarPanDaFazendaExemploEmMemoria(),
    pastagem: criarPastosDaFazendaExemploEmMemoria(),
    ...ligarPadroesEmMemoria(papeis, carteira),
    importacao: criarImportacaoDaFazendaExemploEmMemoria(),
  };
}

export function paginaComLeitoresReais(
  exemplo: PaginaDoCliente,
  reais: LeitoresReaisDaPagina | undefined,
): PaginaDoCliente {
  if (reais === undefined) return exemplo;
  return {
    visao: { ...exemplo.visao, ...reais.visao },
    rebanho: { ...exemplo.rebanho, ...reais.rebanho },
    nutricao: { ...exemplo.nutricao, ...reais.nutricao },
    pastagem: { ...exemplo.pastagem, ...reais.pastagem },
    planos: { ...exemplo.planos, ...reais.planos },
    estoque: { ...exemplo.estoque, ...reais.estoque },
    rotina: { ...exemplo.rotina, ...reais.rotina },
    documentos: { ...exemplo.documentos, ...reais.documentos },
    cadastro: { ...exemplo.cadastro, ...reais.cadastro },
  };
}

export function comporCasosDeUso(
  ambiente: Ambiente,
  armazenamento: Storage,
  nucleo: EstadoDaFlag = flags.nucleo,
): CasosDeUso {
  const cliente = clienteSupabaseCompartilhado(ambiente.supabase);
  const papeis = criarLeitorDePapeisSupabase(cliente);
  const carteira = criarLeitorDaCarteiraSupabase(cliente);
  const real = nucleoReal(nucleo, cliente);
  const casosDeUso = ligarCasosDeUso({
    autenticador: criarAutenticadorSupabase(cliente, armazenamento),
    papeis,
    segundoFator: criarSegundoFatorSupabase(cliente),
    confianca: criarConfiancaNoAparelho(armazenamento),
    relogio: relogioDoAparelho,
    carteira,
    fazendasDaPessoa: criarLeitorDasFazendasDaPessoaSupabase(cliente),
    ...(real?.adaptadores ?? adaptadoresEmMemoria(papeis, carteira)),
    entregas: { ...criarCanalDaEntregaSupabase(cliente), resumir: real?.resumir ?? resumirComFazendaExemplo },
    ids: geradorDeIdDoAparelho,
    paginaDoCliente: paginaComLeitoresReais(paginaDoClienteDeExemplo, real?.paginaDoCliente),
    comandosDoCliente: criarComandosDaPaginaDoCliente(cliente),
    gestao: criarAdaptadoresDaGestaoSupabase(cliente),
    acesso: criarAcessoSupabase(cliente),
    padroesDocumentais: criarPadroesDocumentaisSupabase(cliente),
    regiao: escolherLeitoresDaRegiao(nucleo, () => ({
      ...criarLeitorDaRegiaoSupabase(cliente, relogioDoAparelho),
      ...criarLeitorDaGestaoRegionalSupabase(cliente, relogioDoAparelho),
    })),
    ...escolherConsultor(nucleo, () => criarConsultorSupabase(cliente, relogioDoAparelho)),
    ...fazendaDoDonoReal(nucleo, cliente, relogioDoAparelho),
  });
  return { ...casosDeUso, ...real?.comandos };
}

export type CasosDeUso = TrocarComandos<ReturnType<typeof ligarCasosDeUso>>;

export function escolherLeitoresDaRegiao(
  nucleo: EstadoDaFlag,
  criarReais: () => Required<LeitoresDaRegiao>,
): LeitoresDaRegiao {
  if (nucleo === 'desligada') return {};
  return criarReais();
}

export function comporCampo(ambiente: Ambiente, janela: Window) {
  return comporCampoNoAparelho(clienteSupabaseCompartilhado(ambiente.supabase), janela);
}
