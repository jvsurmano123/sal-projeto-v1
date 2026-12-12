import type { UsuarioParaAutorizar } from '@central/dominio';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../../testes/renderizarNoCampo.tsx';

const CONSULTOR: UsuarioParaAutorizar = {
  id: I.usuario,
  vinculos: [{ papel: 'consultor_responsavel', fazendaId: I.fazenda }],
  equipeMaxima: [],
};

beforeEach(() => {
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (
        aoAchar: (posicao: { coords: { latitude: number; longitude: number; accuracy: number } }) => void,
      ) => {
        aoAchar({ coords: { latitude: -15.5, longitude: -56.1, accuracy: 8 } });
      },
    },
  });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, 'geolocation');
});

describe('E1 · T-104 · fazendas da semana', () => {
  it('mostra a fazenda já no celular e baixa as marcadas com sinal', async () => {
    await renderizarNoCampo({ caminho: '/campo/semana', usuario: CONSULTOR, online: true });
    const lista = await screen.findByRole('list', { name: 'Fazendas da carteira' });
    expect(lista.textContent).toContain('No aparelho');
    fireEvent.click(screen.getByRole('button', { name: 'Baixar 1 fazenda' }));
    expect((await screen.findByText(/Pronto: as fazendas marcadas/)).textContent).toBeDefined();
  });

  it('sem sinal o botão diz o que falta', async () => {
    await renderizarNoCampo({ caminho: '/campo/semana', usuario: CONSULTOR });
    const botao = await screen.findByRole('button', { name: /Sem sinal: conecte para baixar/ });
    expect(botao.getAttribute('aria-disabled')).toBe('true');
  });

  it('desmarcar a fazenda deixa o botão sem nada para baixar', async () => {
    await renderizarNoCampo({ caminho: '/campo/semana', usuario: CONSULTOR, online: true });
    fireEvent.click(await screen.findByRole('checkbox'));
    expect(screen.getByRole('button', { name: /Marque as fazendas da semana/ })).toBeDefined();
  });
});

describe('E1 · D-948 · visita numa fazenda que o celular não baixou', () => {
  it('o consultor abre a visita mesmo assim e a chegada fica na fila', async () => {
    const { cofre } = await renderizarNoCampo({ caminho: `/campo/${I.fazenda}`, usuario: CONSULTOR, pacote: null });
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir visita mesmo assim' }));
    fireEvent.click(await screen.findByRole('link', { name: 'Abrir visita avulsa' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Fazer check-in' }));
    expect(await screen.findByText('Roteiro ainda não baixado')).toBeDefined();
    const fila = await cofre.lerFila(I.fazenda);
    expect(fila.map(({ lancamento }) => lancamento.tipo)).toEqual(['visita_aberta']);
  });

  it('quem é da fazenda não ganha o atalho da visita', async () => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}`, pacote: null });
    expect(await screen.findByText('O aparelho ainda não tem os dados da fazenda')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Abrir visita mesmo assim' })).toBeNull();
  });
});
