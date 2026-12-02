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
  criarPublicarLotacao,
  criarRegistrarVedacao,
  criarSalvarRecomendacaoDaLotacao,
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
  type LeitorDePadroes,
  type LeitorDePapeisNaEquipeMaxima,
  type LeitorDoCadastroDaPastagem,
  type LeitorDePastagem,
  type LeitorDeRebanho,
  type LeitorDeVinculosNaFazenda,
  type Relogio,
  type RepositorioDeDocumentos,
  type SegundoFator,
} from '@central/aplicacao';
import {
  criarLotacaoDaFazendaExemploEmMemoria,
  criarPastosDaFazendaExemploEmMemoria,
  criarVinculosDeConsultorResponsavelEmMemoria,
} from '@central/aplicacao/testes';
import type { Epoca, Fuso, RecomendacaoDaLotacao, UsuarioParaAutorizar } from '@central/dominio';
import { criarConfiancaNoAparelho } from '../plataforma/confiancaNoAparelho';
import { relogioDoAparelho } from '../plataforma/relogio';
import { criarAutenticadorSupabase } from '../plataforma/supabase/autenticadorSupabase';
import { criarClienteSupabase } from '../plataforma/supabase/clienteSupabase';
import { criarLeitorDaCarteiraSupabase } from '../plataforma/supabase/leitorDaCarteiraSupabase.ts';
import { criarLeitorDePapeisSupabase } from '../plataforma/supabase/leitorDePapeisSupabase';
import { criarSegundoFatorSupabase } from '../plataforma/supabase/segundoFatorSupabase';
import type { Ambiente } from './ambiente';

export type AdaptadoresDaCentral = {
  readonly autenticador: Autenticador;
  readonly papeis: LeitorDePapeisNaEquipeMaxima;
  readonly segundoFator: SegundoFator;
  readonly confianca: ConfiancaNoAparelho;
  readonly relogio: Relogio;
  readonly carteira: LeitorDaCarteira;
  readonly vinculos: LeitorDeVinculosNaFazenda;
  readonly lotacao: AdaptadoresDaLotacao;
  readonly pastagem: AdaptadoresDaPastagem;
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
    ...ligarCasosDeUsoDaLotacao(adaptadores),
    ...ligarCasosDeUsoDosPastos(adaptadores),
  };
}

export function comporCasosDeUso(ambiente: Ambiente, armazenamento: Storage) {
  const cliente = criarClienteSupabase(ambiente.supabase);
  return ligarCasosDeUso({
    autenticador: criarAutenticadorSupabase(cliente, armazenamento),
    papeis: criarLeitorDePapeisSupabase(cliente),
    segundoFator: criarSegundoFatorSupabase(cliente),
    confianca: criarConfiancaNoAparelho(armazenamento),
    relogio: relogioDoAparelho,
    carteira: criarLeitorDaCarteiraSupabase(cliente),
    vinculos: criarVinculosDeConsultorResponsavelEmMemoria(),
    lotacao: criarLotacaoDaFazendaExemploEmMemoria(),
    pastagem: criarPastosDaFazendaExemploEmMemoria(),
  });
}

export type CasosDeUso = ReturnType<typeof ligarCasosDeUso>;
