import type {
  CanalDaEntrega,
  CanalDaGestao,
  FalhaDeConexao,
  FazendaDaPessoa,
  LeitorDaCarteira,
  LeitorDeVinculosNaFazenda,
  PaginaDoCliente,
  ResumoDaCarteira,
  ServidorDoCampo,
} from '@central/aplicacao';
import {
  paraInstante,
  sucesso,
  type Instante,
  type PapelNaEquipeMaxima,
  type UsuarioParaAutorizar,
} from '@central/dominio';
import {
  criarAutenticadorEmMemoria,
  criarCanalDaEntregaEmMemoria,
  criarConfiancaEmMemoria,
  criarLeitorDaCarteiraEmMemoria,
  criarLeitorDePapeisEmMemoria,
  criarLeitorDeVinculosEmMemoria,
  criarLotacaoDaFazendaExemploEmMemoria,
  criarPastosDaFazendaExemploEmMemoria,
  criarPanDaFazendaExemploEmMemoria,
  criarPlanejamentoDaFazendaExemploEmMemoria,
  criarRelogioEmMemoria,
  criarRevisaoDaImportacaoEmMemoria,
  criarSegundoFatorEmMemoria,
  dadosDaImportacaoDeExemplo,
  type FazendaEmMemoria,
  type LotacaoEmMemoria,
  type RevisaoDaImportacaoEmMemoria,
  type PlanejamentoEmMemoria,
  type OpcoesDoAutenticadorEmMemoria,
  type OpcoesDoSegundoFatorEmMemoria,
  type PanDaFazendaExemploEmMemoria,
  criarGestaoEmMemoria,
  criarAcessoEmMemoria,
  type OpcoesDoAcessoEmMemoria,
  type GestaoEmMemoria,
  type PadroesDocumentaisEmMemoria,
} from '@central/aplicacao/testes';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import './telasDeTeste.ts';
import { ligarCasosDeUso, type AdaptadoresDaCentral, type LeitoresDaRegiao } from './composicao';
import {
  consultorDeExemplo,
  exemplosDaCentral,
  ligarPadroesEmMemoria,
  paginaDoClienteDeExemplo,
  padroesDeTabelaDeExemplo,
  type PadroesEmMemoria,
} from './composicaoDeExemplo';
import type { ConsultorReal } from './composicaoDoConsultor.ts';
import type { AdaptadoresDaPastagem } from './composicaoDoNucleo';
import type { Flags } from './flags';
import { ProvedorDoCampo } from '../funcionalidades/campo/dados/ProvedorDoCampo';
import { criarCampoDeTeste } from '../funcionalidades/campo/testes/renderizarNoCampo';
import { ProvedorDeCasosDeUso } from './ProvedorDeCasosDeUso';
import { montarRotas } from './rotas';
import { padroesDocumentaisDoCenario } from './padroesDocumentaisDoCenario.ts';

export { criarPadroesEmMemoria } from './composicaoDeExemplo';

export const ENDERECO_DO_APP_ATUAL_DE_TESTE = 'https://app-atual.maxima.test/';

export const CONSULTOR_DE_TESTE = {
  usuarioId: 'usuario-consultor-a',
  email: 'consultor@maxima.test',
  senha: 'senha-de-teste-consultor',
};

export const ADMIN_DA_FAZENDA_DE_TESTE = {
  usuarioId: 'usuario-admin-serra-dourada',
  email: 'admin@serradourada.test',
  senha: 'senha-de-teste-admin',
};

export const AGORA_DE_TESTE = paraInstante(Date.parse('2026-12-02T15:00:00Z'));

export const SEGUNDO_FATOR_CONFIRMADO_HA_UMA_HORA = {
  autenticadorConfirmado: true,
  confirmadoEm: paraInstante(AGORA_DE_TESTE - 3_600_000),
} as const;

export type CenarioDaCentral = Partial<OpcoesDoAutenticadorEmMemoria> & {
  readonly caminho?: string;
  readonly flags?: Flags;
  readonly papeis?: Readonly<Record<string, ReadonlyArray<PapelNaEquipeMaxima>>>;
  readonly segundoFator?: Omit<OpcoesDoSegundoFatorEmMemoria, 'relogio'>;
  readonly confiancas?: Readonly<Record<string, Instante>>;
  readonly carteiras?: Readonly<Record<string, ReadonlyArray<FazendaEmMemoria>>>;
  readonly falhaAoLerCarteira?: FalhaDeConexao;
  readonly leitorDaCarteira?: LeitorDaCarteira;
  readonly resumoDaCarteira?: Partial<ResumoDaCarteira>;
  readonly fazendasDaPessoa?: ReadonlyArray<FazendaDaPessoa>;
  readonly vinculos?: LeitorDeVinculosNaFazenda;
  readonly lotacao?: LotacaoEmMemoria;
  readonly pastagem?: AdaptadoresDaPastagem;
  readonly pan?: PanDaFazendaExemploEmMemoria;
  readonly padroes?: PadroesEmMemoria;
  readonly importacao?: RevisaoDaImportacaoEmMemoria;
  readonly planejamento?: PlanejamentoEmMemoria;
  readonly canalDaEntrega?: CanalDaEntrega;
  readonly gestao?: Partial<GestaoEmMemoria>;
  readonly canalDaGestao?: Partial<CanalDaGestao>;
  readonly paginaDoCliente?: PaginaDoCliente;
  readonly regiao?: LeitoresDaRegiao;
  readonly acesso?: OpcoesDoAcessoEmMemoria;
  readonly padroesDocumentais?: PadroesDocumentaisEmMemoria;
  readonly consultor?: ConsultorReal;
  readonly servidorDoCampo?: ServidorDoCampo;
  readonly comandosDoCliente?: AdaptadoresDaCentral['comandosDoCliente'];
  readonly fazendaDoDono?: NonNullable<AdaptadoresDaCentral['fazendaDoDono']>;
};

export const CHAVE_DE_ENTREGA_DE_TESTE = '0190f3a2-7c4e-7a10-9b1d-00000000e001';

export const NUCLEO_LIGADO: Flags = { blocoCampo: 'desligada', nucleo: 'ligada' };

export const CENTRAL_COMPLETA: Flags = { blocoCampo: 'desligada', nucleo: 'ligada', centralCompleta: 'ligada' };

export const FAZENDA_EXEMPLO: FazendaEmMemoria = {
  fazendaId: 'fazenda-exemplo',
  nome: 'Fazenda Exemplo',
  municipio: 'Nova Xavantina',
  uf: 'MT',
  clienteId: 'cliente-exemplo',
  clienteNome: 'Agropecuária Exemplo',
};

export const FAZENDA_AURORA: FazendaEmMemoria = {
  fazendaId: 'fazenda-aurora',
  nome: 'Fazenda Aurora',
  municipio: 'Água Boa',
  uf: 'MT',
  clienteId: 'cliente-exemplo',
  clienteNome: 'Agropecuária Exemplo',
};

export const SITIO_BOA_VISTA: FazendaEmMemoria = {
  fazendaId: 'sitio-boa-vista',
  nome: 'Sítio Boa Vista',
  clienteId: 'cliente-boa-vista',
  clienteNome: 'Pecuária Boa Vista',
};

export const CONSULTOR_RESPONSAVEL_PELA_FAZENDA_EXEMPLO: UsuarioParaAutorizar = {
  id: CONSULTOR_DE_TESTE.usuarioId,
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: 'fazenda-exemplo' }],
  equipeMaxima: ['consultor'],
};

function vinculosDo(cenario: CenarioDaCentral): LeitorDeVinculosNaFazenda {
  return (
    cenario.vinculos ??
    criarLeitorDeVinculosEmMemoria({ [CONSULTOR_DE_TESTE.usuarioId]: CONSULTOR_RESPONSAVEL_PELA_FAZENDA_EXEMPLO })
  );
}

function fazendaExemplo(cenario: CenarioDaCentral) {
  return {
    vinculos: vinculosDo(cenario),
    pastagem: cenario.pastagem ?? criarPastosDaFazendaExemploEmMemoria(),
    entregas: cenario.canalDaEntrega ?? criarCanalDaEntregaEmMemoria(),
    ids: { gerar: () => CHAVE_DE_ENTREGA_DE_TESTE },
    lotacao: cenario.lotacao ?? criarLotacaoDaFazendaExemploEmMemoria(),
    planejamento: cenario.planejamento ?? criarPlanejamentoDaFazendaExemploEmMemoria(),
    pan: cenario.pan ?? criarPanDaFazendaExemploEmMemoria(),
    importacao: cenario.importacao ?? criarRevisaoDaImportacaoEmMemoria(dadosDaImportacaoDeExemplo('fazenda-exemplo')),
  };
}

function gestaoDo(cenario: CenarioDaCentral) {
  const gestao = criarGestaoEmMemoria({
    autor: CONSULTOR_RESPONSAVEL_PELA_FAZENDA_EXEMPLO,
    agora: new Date(AGORA_DE_TESTE).toISOString(),
    ...cenario.gestao,
  });
  return cenario.canalDaGestao === undefined
    ? gestao
    : { ...gestao, canal: { ...gestao.canal, ...cenario.canalDaGestao } };
}

function composicaoDeExemploDoCenario(cenario: CenarioDaCentral) {
  return {
    exemplos: exemplosDaCentral,
    consultor: cenario.consultor ?? consultorDeExemplo,
    padroesDeTabela: padroesDeTabelaDeExemplo,
    ...(cenario.regiao === undefined ? {} : { regiao: cenario.regiao }),
    ...(cenario.servidorDoCampo === undefined ? {} : { servidorDoCampo: cenario.servidorDoCampo }),
    ...(cenario.comandosDoCliente === undefined ? {} : { comandosDoCliente: cenario.comandosDoCliente }),
    ...(cenario.fazendaDoDono === undefined ? {} : { fazendaDoDono: cenario.fazendaDoDono }),
  };
}

function montarRoteiro(cenario: CenarioDaCentral, casosDeUso: ReturnType<typeof ligarCasosDeUso>) {
  const roteador = createMemoryRouter(
    montarRotas({
      flags: cenario.flags ?? { blocoCampo: 'desligada', nucleo: 'desligada' },
      enderecoDoAppAtual: ENDERECO_DO_APP_ATUAL_DE_TESTE,
    }),
    { initialEntries: [cenario.caminho ?? '/'] },
  );
  render(
    <ProvedorDeCasosDeUso casosDeUso={casosDeUso}>
      <ProvedorDoCampo campo={criarCampoDeTeste({}).campo}>
        <RouterProvider router={roteador} />
      </ProvedorDoCampo>
    </ProvedorDeCasosDeUso>,
  );
  return roteador;
}

export function abrirCentral(cenario: CenarioDaCentral = {}) {
  const autenticador = criarAutenticadorEmMemoria({
    contas: [CONSULTOR_DE_TESTE, ADMIN_DA_FAZENDA_DE_TESTE],
    ...cenario,
  });
  const relogio = criarRelogioEmMemoria(AGORA_DE_TESTE);
  const segundoFator = criarSegundoFatorEmMemoria({
    relogio,
    ...(cenario.segundoFator ?? SEGUNDO_FATOR_CONFIRMADO_HA_UMA_HORA),
  });
  const confianca = criarConfiancaEmMemoria(cenario.confiancas);
  const nucleo = fazendaExemplo(cenario);
  const papeis = criarLeitorDePapeisEmMemoria(cenario.papeis ?? { [CONSULTOR_DE_TESTE.usuarioId]: ['consultor'] });
  const carteira =
    cenario.leitorDaCarteira ??
    criarLeitorDaCarteiraEmMemoria(cenario.carteiras ?? {}, cenario.falhaAoLerCarteira, cenario.resumoDaCarteira);
  const padroes = ligarPadroesEmMemoria(papeis, carteira, cenario.padroes);
  const casosDeUso = ligarCasosDeUso({
    autenticador,
    papeis,
    segundoFator,
    confianca,
    relogio,
    carteira,
    fazendasDaPessoa: { lerFazendasDaPessoa: () => Promise.resolve(sucesso(cenario.fazendasDaPessoa ?? [])) },
    ...nucleo,
    ...padroes,
    paginaDoCliente: cenario.paginaDoCliente ?? paginaDoClienteDeExemplo,
    gestao: gestaoDo(cenario),
    acesso: criarAcessoEmMemoria(cenario.acesso).adaptadores,
    padroesDocumentais: padroesDocumentaisDoCenario({
      padroes: cenario.padroesDocumentais,
      papeis: cenario.papeis?.[CONSULTOR_DE_TESTE.usuarioId] ?? ['consultor'],
      usuarioId: CONSULTOR_DE_TESTE.usuarioId,
      relogio,
    }),
    ...composicaoDeExemploDoCenario(cenario),
  });
  const roteador = montarRoteiro(cenario, casosDeUso);
  return { autenticador, roteador, casosDeUso, segundoFator, confianca, padroes, ...nucleo };
}

export const SESSAO_DO_CONSULTOR = {
  estadoInicial: { tipo: 'ativa', sessao: { usuarioId: CONSULTOR_DE_TESTE.usuarioId } },
} as const;

export function abrirComoPapel(papel: PapelNaEquipeMaxima, caminho: string, cenario: CenarioDaCentral = {}) {
  return abrirCentral({
    ...SESSAO_DO_CONSULTOR,
    flags: NUCLEO_LIGADO,
    caminho,
    papeis: { [CONSULTOR_DE_TESTE.usuarioId]: [papel] },
    carteiras: { [CONSULTOR_DE_TESTE.usuarioId]: [FAZENDA_EXEMPLO] },
    ...cenario,
  });
}
