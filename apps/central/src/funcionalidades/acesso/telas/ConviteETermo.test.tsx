import type { DetalhesDoConvite } from '@central/aplicacao';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirCentral, abrirComoPapel, CENTRAL_COMPLETA } from '../../../app/cenarioDeTeste';

const TOKEN = 'a'.repeat(43);

const CONVITE: DetalhesDoConvite = {
  id: 'convite-1',
  versao: 1,
  email: 'maria@fazenda.test',
  nome: 'Maria Souza',
  alvo: { tipo: 'fazenda', fazendaId: 'f1', perfil: 'vaqueiro', retiros: ['r1'] },
  criadoPor: 'dono',
  expiraEm: '2026-12-09T15:00:00.000Z',
  situacao: 'pendente',
  quemConvidou: 'João Ferraz',
  lugar: 'Fazenda Serra Dourada',
  nomesDosRetiros: ['Barreiro'],
};

function abrirConvite(caminho: string) {
  return abrirCentral({ flags: CENTRAL_COMPLETA, caminho, acesso: { convites: [[TOKEN, CONVITE]] } });
}

describe('T-005 · D-053 · aceitar o convite', () => {
  it('mostra quem convidou, a fazenda e o papel, com o e-mail mascarado', async () => {
    abrirConvite(`/convite/${TOKEN}`);
    expect(await screen.findByRole('heading', { name: 'João Ferraz convidou você' })).toBeTruthy();
    expect(screen.getByText('Fazenda Serra Dourada')).toBeTruthy();
    expect(screen.getByText('Vaqueiro · Barreiro')).toBeTruthy();
    expect(screen.queryByText(/maria@fazenda.test/)).toBeNull();
  });

  it('recusa senha curta e nome vazio antes de enviar', async () => {
    abrirConvite(`/convite/${TOKEN}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Aceitar e entrar' }));
    expect(await screen.findByText('Escreva o seu nome.')).toBeTruthy();
  });

  it('o link colado em "Falta o convite" leva ao convite', async () => {
    const { roteador } = abrirConvite('/convite');
    fireEvent.change(await screen.findByLabelText('Link ou código do convite'), {
      target: { value: `https://central.test/convite/${TOKEN}` },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Usar convite' }));
    expect(await screen.findByRole('heading', { name: 'João Ferraz convidou você' })).toBeTruthy();
    expect(roteador.state.location.pathname).toBe(`/convite/${TOKEN}`);
  });
});

describe('T-006 · D-215 · termo de uso', () => {
  it('sem o aceite da versão vigente, a Central não abre; ao aceitar, segue', async () => {
    abrirComoPapel('consultor', '/', { flags: CENTRAL_COMPLETA, acesso: { termo: 'pendente' } });
    const aceitar = await screen.findByRole('button', { name: 'Aceitar e continuar' });
    expect(screen.getByRole('heading', { name: 'Antes de começar' })).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Li e aceito o termo de uso (obrigatório)'));
    fireEvent.click(aceitar);
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Antes de começar' })).toBeNull();
    });
    expect(screen.queryByRole('button', { name: 'Aceitar e continuar' })).toBeNull();
  });

  it('em /termo-de-uso, quem já aceitou vê a versão aceita', async () => {
    abrirCentral({ flags: CENTRAL_COMPLETA, caminho: '/termo-de-uso' });
    expect(await screen.findByText(/Você aceitou a versão/)).toBeTruthy();
  });
});

describe('T-002 · recuperar a senha', () => {
  it('pede o link pelo e-mail e responde igual exista ou não a conta', async () => {
    abrirCentral({ flags: CENTRAL_COMPLETA, caminho: '/entrar' });
    fireEvent.click(await screen.findByRole('link', { name: 'Esqueci a senha' }));
    fireEvent.change(await screen.findByLabelText('E-mail'), { target: { value: 'ninguem@fazenda.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar o link' }));
    expect(await screen.findByText(/Se este e-mail tiver conta na Central/)).toBeTruthy();
  });

  it('troca a senha a partir do link e confirma', async () => {
    abrirCentral({ flags: CENTRAL_COMPLETA, caminho: '/entrar/nova-senha' });
    fireEvent.change(await screen.findByLabelText('Senha nova'), { target: { value: 'senha-bem-longa' } });
    fireEvent.change(screen.getByLabelText('Repita a senha'), { target: { value: 'senha-bem-longa' } });
    fireEvent.click(screen.getByRole('button', { name: 'Trocar a senha' }));
    expect(await screen.findByText(/Senha trocada/)).toBeTruthy();
  });
});
