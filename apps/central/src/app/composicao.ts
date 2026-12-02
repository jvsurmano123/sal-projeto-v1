import {
  REVISAO_DE_DOCUMENTO_NOVO,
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
  criarAnoDoProximoPan,
  criarCriarRascunhoDoPan,
  criarEditarCabecasPlanejadas,
  criarEditarCelulaDoPan,
  criarPreencherComUsoAtual,
  criarPreviaDoUsoAtual,
  criarPublicarPan,
  criarResumoDoPan,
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
  type ConteudoDaLotacao,
  type LeitorDaCarteira,
  type LeitorDePadroes,
  type LeitorDePadroesVigentes,
  type LeitorDePapeisNaEquipeMaxima,
  type LeitorDoCadastroDaPastagem,
  type LeitorDePastagem,
  type LeitorDeRebanho,
  type LeitorDeNutricao,
  type LeitorDoRebanhoAtual,
  type LeitorDeVinculosNaFazenda,
  type PedidoDoPan,
  type Relogio,
  type RepositorioDeDocumentos,
  type RepositorioDoPan,
  type SegundoFator,
} from '@central/aplicacao';
import {
  criarLotacaoDaFazendaExemploEmMemoria,
  criarPanDaFazendaExemploEmMemoria,
  criarPastosDaFazendaExemploEmMemoria,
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
import { geradorDeIdDoAparelho } from '../plataforma/ids.ts';
import { resumirComFazendaExemplo } from '../plataforma/memoria/resumoDaFazendaExemplo.ts';
import { relogioDoAparelho } from '../plataforma/relogio';
import { criarAutenticadorSupabase } from '../plataforma/supabase/autenticadorSupabase';
import { criarCanalDaEntregaSupabase } from '../plataforma/supabase/canalDaEntregaSupabase.ts';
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
  readonly pan: AdaptadoresDoPan;
  readonly entregas: CanalDaEntrega;
  readonly ids: GeradorDeId;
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
  const publicar = criarPublicarLotacao(dependencias);
  const abrir = criarAbrirDocumentoDaLotacao({ documentos });
  const fazendaDo = (fazendaId: string) => ({ id: fazendaId, fuso });
  return {
    consultarLotacao: ({ usuario, fazendaId, epoca }: PedidoDaLotacao & { readonly epoca: Epoca }) =>
      consultar({ usuario, fazenda: fazendaDo(fazendaId), epoca }),
    salvarRecomendacaoDaLotacao: (
      pedido: PedidoDaLotacao & { readonly epoca: Epoca; readonly recomendacao: RecomendacaoDaLotacao },
    ) =>
      documentos.buscar(pedido.fazendaId).then((guardado) =>
        salvar({
          ...pedido,
          fazenda: fazendaDo(pedido.fazendaId),
          revisao: guardado?.revisao ?? REVISAO_DE_DOCUMENTO_NOVO,
        }),
      ),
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
    sairDaCentral: autenticador.sair,
    observarFimDaSessao: autenticador.observarFimDaSessao,
    consultarCarteira: criarConsultarCarteira({ autenticador, carteira }),
    abrirFazendaDaCarteira: criarAbrirFazendaDaCarteira({ autenticador, carteira }),
    lerUsuarioNaFazenda: criarLerUsuarioNaFazenda({ autenticador, vinculos }),
    ...ligarCasosDeUsoDaLotacao(adaptadores),
    ...ligarCasosDeUsoDosPastos(adaptadores),
    ...ligarCasosDeUsoDoPan(adaptadores),
    resumirParaEntrega: entregas.resumir,
    verPreviaDaEntrega: entregas.verPrevia,
    entregarDocumento: entregas.entregar,
    baixarEntrega: entregas.baixar,
    novaChaveDeEntrega: ids.gerar,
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
    pan: criarPanDaFazendaExemploEmMemoria(),
    entregas: { ...criarCanalDaEntregaSupabase(cliente), resumir: resumirComFazendaExemplo },
    ids: geradorDeIdDoAparelho,
  });
}

export type CasosDeUso = ReturnType<typeof ligarCasosDeUso>;
