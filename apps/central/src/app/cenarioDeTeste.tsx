import type { FalhaDeConexao, LeitorDaCarteira } from '@central/aplicacao';
import { paraInstante, type Instante, type PapelNaEquipeMaxima } from '@central/dominio';
import {
  criarAutenticadorEmMemoria,
  criarConfiancaEmMemoria,
  criarLeitorDaCarteiraEmMemoria,
  criarLeitorDePapeisEmMemoria,
  criarRelogioEmMemoria,
  criarSegundoFatorEmMemoria,
  type FazendaEmMemoria,
  type OpcoesDoAutenticadorEmMemoria,
  type OpcoesDoSegundoFatorEmMemoria,
} from '@central/aplicacao/testes';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ligarCasosDeUso, ligarPadroesEmMemoria, type PadroesEmMemoria } from './composicao';

export { criarPadroesEmMemoria } from './composicao';
import type { Flags } from './flags';
import { ProvedorDeCasosDeUso } from './ProvedorDeCasosDeUso';
import { montarRotas } from './rotas';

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
  readonly padroes?: PadroesEmMemoria;
};

export const NUCLEO_LIGADO: Flags = { blocoCampo: 'desligada', nucleo: 'ligada' };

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
  const papeis = criarLeitorDePapeisEmMemoria(cenario.papeis ?? { [CONSULTOR_DE_TESTE.usuarioId]: ['consultor'] });
  const carteira =
    cenario.leitorDaCarteira ?? criarLeitorDaCarteiraEmMemoria(cenario.carteiras ?? {}, cenario.falhaAoLerCarteira);
  const padroes = ligarPadroesEmMemoria(papeis, carteira, cenario.padroes);
  const casosDeUso = ligarCasosDeUso({
    autenticador,
    papeis,
    segundoFator,
    confianca,
    relogio,
    carteira,
    ...padroes,
  });
  const roteador = createMemoryRouter(
    montarRotas({
      flags: cenario.flags ?? { blocoCampo: 'desligada', nucleo: 'desligada' },
      enderecoDoAppAtual: ENDERECO_DO_APP_ATUAL_DE_TESTE,
    }),
    { initialEntries: [cenario.caminho ?? '/'] },
  );
  render(
    <ProvedorDeCasosDeUso casosDeUso={casosDeUso}>
      <RouterProvider router={roteador} />
    </ProvedorDeCasosDeUso>,
  );
  return { autenticador, roteador, casosDeUso, segundoFator, confianca, padroes };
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
