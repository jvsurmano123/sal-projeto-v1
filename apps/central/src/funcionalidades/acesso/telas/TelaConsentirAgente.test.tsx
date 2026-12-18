import { criarAbrirPedidoDeConexao } from '@central/aplicacao';
import {
  APP_DE_IA_EM_MEMORIA,
  criarConexoesDeAgenteEmMemoria,
  RETORNO_DO_APP_EM_MEMORIA,
  type OpcoesDasConexoesEmMemoria,
} from '@central/aplicacao/testes';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ProvedorDeCasosDeUso } from '../../../app/ProvedorDeCasosDeUso.tsx';
import { abrirCentral, abrirComoPapel } from '../../../app/cenarioDeTeste';
import { CartaoDosAppsConectados } from '../componentes/AppsConectados.tsx';
import { TelaConsentirAgente } from './TelaConsentirAgente.tsx';

const AUTORIZACAO = 'autorizacao-1';
const CAMINHO = `/oauth/consentir?authorization_id=${AUTORIZACAO}`;

function abrirConsentimento(opcoes: OpcoesDasConexoesEmMemoria, caminho = CAMINHO) {
  const { casosDeUso } = abrirCentral();
  cleanup();
  const conexoes = criarConexoesDeAgenteEmMemoria(opcoes);
  const acesso = { ...casosDeUso.acesso, ...conexoes.adaptadores };
  const destinos: string[] = [];
  render(
    <ProvedorDeCasosDeUso
      casosDeUso={{ ...casosDeUso, acesso, abrirPedidoDeConexao: criarAbrirPedidoDeConexao(conexoes.adaptadores) }}
    >
      <MemoryRouter initialEntries={[caminho]}>
        <TelaConsentirAgente
          irPara={(destino) => {
            destinos.push(destino);
          }}
        />
      </MemoryRouter>
    </ProvedorDeCasosDeUso>,
  );
  return { conexoes: conexoes.estado, destinos };
}

describe('D-1047 · D-1048 · consentimento para um app de IA', () => {
  it('dentro do portão: a pessoa da equipe Máxima vê o app pedindo acesso', async () => {
    abrirComoPapel('consultor', CAMINHO);
    expect(
      await screen.findByRole('heading', { name: `Conectar o ${APP_DE_IA_EM_MEMORIA.nome} à Central` }),
    ).toBeTruthy();
  });

  it('com o segundo fator, confirma antes de abrir e mostra o que o app vai poder fazer e para onde volta', async () => {
    const { conexoes } = abrirConsentimento({ nivel: 'aal2' });
    expect(await screen.findByRole('heading', { name: 'Conectar o Claude à Central' })).toBeTruthy();
    expect(screen.getByText(/mesmo que você pode, em seu nome/)).toBeTruthy();
    expect(screen.getByText(/Cada ação fica registrada como feita pelo Claude/)).toBeTruthy();
    expect(screen.getByText(new URL(RETORNO_DO_APP_EM_MEMORIA).host)).toBeTruthy();
    expect(conexoes.confirmadas).toEqual([AUTORIZACAO]);
  });

  it('Permitir aprova e volta para o app com o código', async () => {
    const { conexoes, destinos } = abrirConsentimento({ nivel: 'aal2' });
    fireEvent.click(await screen.findByRole('button', { name: 'Permitir' }));
    expect(await screen.findByRole('heading', { name: 'Conectado' })).toBeTruthy();
    expect(conexoes.decisoes).toEqual([{ autorizacaoId: AUTORIZACAO, decisao: 'aprovar' }]);
    await waitFor(() => {
      expect(destinos).toEqual([`${RETORNO_DO_APP_EM_MEMORIA}?code=codigo-em-memoria`]);
    });
    expect(screen.getByRole('link', { name: 'Se não voltar sozinho, toque aqui' }).getAttribute('href')).toBe(
      destinos[0],
    );
  });

  it('Recusar devolve o app sem acesso', async () => {
    const { conexoes, destinos } = abrirConsentimento({ nivel: 'aal1' });
    fireEvent.click(await screen.findByRole('button', { name: 'Recusar' }));
    expect(await screen.findByRole('heading', { name: 'Conexão recusada' })).toBeTruthy();
    expect(conexoes.decisoes).toEqual([{ autorizacaoId: AUTORIZACAO, decisao: 'recusar' }]);
    await waitFor(() => {
      expect(destinos).toEqual([`${RETORNO_DO_APP_EM_MEMORIA}?error=access_denied`]);
    });
  });

  it('app já aprovado antes: confirma o segundo fator e volta direto, sem perguntar', async () => {
    const { conexoes, destinos } = abrirConsentimento({ nivel: 'aal2', jaAprovado: true });
    await waitFor(() => {
      expect(destinos).toEqual([`${RETORNO_DO_APP_EM_MEMORIA}?code=codigo-em-memoria`]);
    });
    expect(conexoes.confirmadas).toEqual([AUTORIZACAO]);
    expect(screen.queryByRole('button', { name: 'Permitir' })).toBeNull();
  });

  it('pedido vencido: diz o que fazer e não libera nada', async () => {
    const { destinos } = abrirConsentimento({ nivel: 'aal2', vencido: true });
    expect(await screen.findByRole('heading', { name: 'Não deu para conectar' })).toBeTruthy();
    expect(screen.getByText(/venceu ou já foi usado/)).toBeTruthy();
    expect(destinos).toEqual([]);
  });

  it('link sem o número do pedido: avisa sem chamar o Auth', async () => {
    const { conexoes } = abrirConsentimento({ nivel: 'aal2' }, '/oauth/consentir');
    expect(await screen.findByText(/não trouxe o pedido de conexão/)).toBeTruthy();
    expect(conexoes.confirmadas).toEqual([]);
  });
});

describe('ADR 0009 · apps de IA conectados, revogáveis a qualquer momento', () => {
  function abrirCartao(opcoes: OpcoesDasConexoesEmMemoria) {
    const { casosDeUso } = abrirCentral();
    cleanup();
    const conexoes = criarConexoesDeAgenteEmMemoria(opcoes);
    render(
      <ProvedorDeCasosDeUso casosDeUso={{ ...casosDeUso, acesso: { ...casosDeUso.acesso, ...conexoes.adaptadores } }}>
        <CartaoDosAppsConectados />
      </ProvedorDeCasosDeUso>,
    );
    return conexoes.estado;
  }

  it('sem app conectado, diz isso', async () => {
    abrirCartao({});
    expect(await screen.findByText('Nenhum app de IA conectado.')).toBeTruthy();
  });

  it('lista o app com a data e desliga na hora', async () => {
    const estado = abrirCartao({ apps: [{ app: APP_DE_IA_EM_MEMORIA, conectadoEm: '2026-12-18T12:00:00.000Z' }] });
    expect(await screen.findByText('Claude')).toBeTruthy();
    expect(screen.getByText('Conectado em 18/12/2026')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Desligar o Claude' }));
    expect(await screen.findByText('Nenhum app de IA conectado.')).toBeTruthy();
    expect(estado.apps).toEqual([]);
  });
});
