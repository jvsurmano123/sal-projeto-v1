import type { FotoPendente } from '@central/aplicacao';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { abrir, I } from './apoio.ts';

afterEach(cleanup);

const FOTO: FotoPendente = {
  id: 'foto-1',
  fazendaId: I.fazenda,
  eventoId: 'evento-1',
  jpegBase64: '/9j/4AAQSkZJRgABAQAAAQABAAD',
  tiradaEm: '2026-12-03T10:00:00.000Z',
  latitude: null,
  longitude: null,
  precisaoM: null,
  situacao: 'aguardando_envio',
  erro: null,
};

describe('D-729 · fila de fotos no aparelho', () => {
  it('mostra as fotos guardadas e só deixa enviar no Wi-Fi', async () => {
    const { fotos } = await abrir('pasto/avaliacao');
    await screen.findByLabelText('Pasto');
    await fotos.cofre.guardar(FOTO);
    expect(await screen.findByText('1 foto aguardando')).toBeTruthy();
    expect(screen.getByText('só no Wi-Fi')).toBeTruthy();
  });

  it('a tela de avaliação oferece a captura quando ainda não há foto', async () => {
    await abrir('pasto/avaliacao');
    await screen.findByLabelText('Pasto');
    expect(screen.getByRole('button', { name: 'Tirar foto' })).toBeTruthy();
  });
});
