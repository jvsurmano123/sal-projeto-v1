import type { PapelNaEquipeMaxima } from '@central/dominio';
import {
  criarAutenticadorEmMemoria,
  criarLeitorDePapeisEmMemoria,
  type OpcoesDoAutenticadorEmMemoria,
} from '@central/aplicacao/testes';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { ligarCasosDeUso } from './composicao';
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

export type CenarioDaCentral = Partial<OpcoesDoAutenticadorEmMemoria> & {
  readonly caminho?: string;
  readonly flags?: Flags;
  readonly papeis?: Readonly<Record<string, ReadonlyArray<PapelNaEquipeMaxima>>>;
};

export function abrirCentral(cenario: CenarioDaCentral = {}) {
  const autenticador = criarAutenticadorEmMemoria({
    contas: [CONSULTOR_DE_TESTE, ADMIN_DA_FAZENDA_DE_TESTE],
    ...cenario,
  });
  const casosDeUso = ligarCasosDeUso({
    autenticador,
    papeis: criarLeitorDePapeisEmMemoria(cenario.papeis ?? { [CONSULTOR_DE_TESTE.usuarioId]: ['consultor'] }),
  });
  const roteador = createMemoryRouter(
    montarRotas({
      flags: cenario.flags ?? { blocoCampo: 'desligada' },
      enderecoDoAppAtual: ENDERECO_DO_APP_ATUAL_DE_TESTE,
    }),
    { initialEntries: [cenario.caminho ?? '/'] },
  );
  render(
    <ProvedorDeCasosDeUso casosDeUso={casosDeUso}>
      <RouterProvider router={roteador} />
    </ProvedorDeCasosDeUso>,
  );
  return { autenticador, roteador, casosDeUso };
}

export const SESSAO_DO_CONSULTOR = {
  estadoInicial: { tipo: 'ativa', sessao: { usuarioId: CONSULTOR_DE_TESTE.usuarioId } },
} as const;
