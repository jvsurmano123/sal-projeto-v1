import { HOJE_NO_CAMPO, pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProvedorDasFotos, useGuardarFoto } from '../dados/fotosNaoGuardadas.tsx';
import { procurarLocalizacao } from '../componentes/localizacaoDoAparelho.ts';
import { ProvedorDoCampo } from '../dados/ProvedorDoCampo.tsx';
import { criarCampoDeTeste, IDS_DO_CAMPO as I } from './renderizarNoCampo.tsx';

type PosicaoDeTeste = {
  readonly coords: Pick<GeolocationCoordinates, 'latitude' | 'longitude' | 'accuracy'>;
};

const FOTO = { fazendaId: I.fazenda, eventoId: `evento-${HOJE_NO_CAMPO}`, jpegBase64: 'AAAA' };

function Botao() {
  const guardar = useGuardarFoto();
  return (
    <button type="button" onClick={() => void guardar(FOTO, procurarLocalizacao())}>
      Guardar
    </button>
  );
}

function abrir() {
  const { campo, fotos } = criarCampoDeTeste({ pacote: pacoteDoCampoDeTeste() });
  render(
    <ProvedorDoCampo campo={campo}>
      <ProvedorDasFotos>
        <Botao />
      </ProvedorDasFotos>
    </ProvedorDoCampo>,
  );
  return fotos;
}

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'geolocation');
});

describe('SAA-263 · a foto tirada é guardada na hora', () => {
  it('guarda antes de o GPS responder e completa a localização depois', async () => {
    let responder: ((posicao: PosicaoDeTeste) => void) | undefined;
    const getCurrentPosition = (aoAchar: (posicao: PosicaoDeTeste) => void) => {
      responder = aoAchar;
    };
    Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition }, configurable: true });
    const fotos = abrir();
    fireEvent.click(screen.getByText('Guardar'));
    await waitFor(() => {
      expect(fotos.fotos()).toMatchObject([{ jpegBase64: 'AAAA', latitude: null }]);
    });
    responder?.({ coords: { latitude: -15, longitude: -50, accuracy: 8 } });
    await waitFor(() => {
      expect(fotos.fotos()).toMatchObject([{ latitude: -15, longitude: -50, precisaoM: 8 }]);
    });
  });

  it('quando o aparelho não consegue guardar, avisa e tenta de novo com a mesma foto', async () => {
    const fotos = abrir();
    const guardar = vi.spyOn(fotos.cofre, 'guardar').mockRejectedValueOnce(new Error('sem espaço'));
    fireEvent.click(screen.getByText('Guardar'));
    expect((await screen.findByRole('alert')).textContent).toBe('O lançamento foi guardado, mas a foto não.');
    expect(fotos.fotos()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    expect(guardar).toHaveBeenCalledTimes(2);
    expect(fotos.fotos()).toMatchObject([{ jpegBase64: 'AAAA' }]);
  });

  it('dois toques em Tentar de novo gravam a foto uma vez só', async () => {
    const fotos = abrir();
    const guardarDeVerdade = fotos.cofre.guardar;
    let liberar: () => void = () => undefined;
    const espera = new Promise<void>((pronto) => {
      liberar = pronto;
    });
    const guardar = vi
      .spyOn(fotos.cofre, 'guardar')
      .mockRejectedValueOnce(new Error('sem espaço'))
      .mockImplementation((foto) => espera.then(() => guardarDeVerdade(foto)));
    fireEvent.click(screen.getByText('Guardar'));
    const tentar = await screen.findByRole('button', { name: 'Tentar de novo' });
    fireEvent.click(tentar);
    fireEvent.click(tentar);
    const guardando = await screen.findByRole('button', { name: 'Guardando…' });
    expect(guardando.getAttribute('aria-busy')).toBe('true');
    fireEvent.click(guardando);
    fireEvent.click(screen.getByRole('button', { name: 'Ficar sem a foto' }));
    expect(screen.getByRole('alert')).toBeTruthy();
    liberar();
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    expect(guardar).toHaveBeenCalledTimes(2);
    expect(fotos.fotos()).toHaveLength(1);
  });

  it('quando falha de novo, libera o botão e anuncia outra vez', async () => {
    const fotos = abrir();
    vi.spyOn(fotos.cofre, 'guardar').mockRejectedValue(new Error('sem espaço'));
    fireEvent.click(screen.getByText('Guardar'));
    const primeiro = await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).not.toBe(primeiro);
    });
    expect(screen.getByRole('button', { name: 'Tentar de novo' }).getAttribute('aria-disabled')).toBe('false');
  });
});
