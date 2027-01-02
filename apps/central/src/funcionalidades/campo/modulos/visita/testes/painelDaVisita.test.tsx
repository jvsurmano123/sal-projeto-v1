import type { FatoDoCampo } from '@central/dominio';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { comprimirParaJpeg } from '../../../componentes/fotoDoCelular.ts';
import { abrir, esperarNaFila, I } from '../../rotina/testes/apoio.ts';
import { consultor, desligarGps, ligarGps, pacoteDaVisita, preparoCru } from './preparoDeTeste.ts';

vi.mock('../../../componentes/fotoDoCelular.ts', () => ({ comprimirParaJpeg: vi.fn() }));

const KM_INICIAL = 'Km inicial do veículo';
const KM_FINAL = 'Km final do veículo';
const COCHO = /Espaço de cocho/;
const SEM_KM = /Encerrar sem km/;

const clicar = (nome: string | RegExp) => fireEvent.click(screen.getByRole('button', { name: nome }));
const escrever = (rotulo: string, value: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
const conferir = (rotulo: string, valor: string) => {
  expect(screen.getByLabelText(rotulo)).toHaveProperty('value', valor);
};
const painel = () => within(screen.getByRole('region', { name: 'Foto do painel' }));
const rascunhos = () => Object.keys(window.localStorage).filter((chave) => chave.includes('rascunho'));

async function abrirChegada(id: string = I.usuario) {
  const usuario = { ...consultor('consultor_responsavel'), id };
  const pacote = pacoteDaVisita({ preparo: preparoCru() });
  const aberta = await abrir('visita/nova', { usuario, pacote });
  await screen.findByRole('button', { name: 'Fazer check-in' });
  return aberta;
}

async function fotografarPainel(container: HTMLElement) {
  const camera = container.querySelector('input[type="file"]');
  if (camera === null) throw new Error('faltou a câmera');
  fireEvent.change(camera, { target: { files: [new File(['x'], 'f.jpg', { type: 'image/jpeg' })] } });
  await painel().findByRole('img');
}

async function chegarNaSaida() {
  const aberta = await abrirChegada();
  clicar('Fazer check-in');
  fireEvent.click(await screen.findByRole('button', { name: 'Ir para a saída' }));
  await screen.findByLabelText(KM_FINAL);
  return aberta;
}

const tipos = (fila: ReadonlyArray<Pick<FatoDoCampo, 'tipo'>>) => fila.map(({ tipo }) => tipo);

beforeEach(() => {
  window.localStorage.clear();
  vi.mocked(comprimirParaJpeg).mockResolvedValue('AAAA');
  ligarGps();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
  desligarGps();
});

describe('SAA-267 · a foto do painel na saída', () => {
  it('sem o km final aparece em Falta salvar e não deixa encerrar sem km', async () => {
    const { container } = await chegarNaSaida();
    expect(screen.getByRole('button', { name: SEM_KM })).toBeDefined();
    await fotografarPainel(container);
    const falta = within(screen.getByRole('region', { name: 'Falta salvar' }));
    expect(falta.getByText('Foto do painel')).toBeDefined();
    expect(falta.getByText('Escreva o km final para salvar a foto, ou descarte.')).toBeDefined();
    expect(falta.queryByRole('link')).toBeNull();
    expect(screen.queryByRole('button', { name: SEM_KM })).toBeNull();
  });

  it('com o km final a foto vai com o odômetro', async () => {
    const { container, cofre, fotos } = await chegarNaSaida();
    await fotografarPainel(container);
    escrever(KM_FINAL, '900');
    expect(screen.queryByRole('region', { name: 'Falta salvar' })).toBeNull();
    clicar(SEM_KM);
    const fila = await esperarNaFila(cofre, 3);
    expect(tipos(fila)).toEqual(['visita_aberta', 'odometro_final', 'visita_encerrada']);
    expect(fotos.fotos()).toMatchObject([{ eventoId: fila[1]?.id, jpegBase64: 'AAAA' }]);
  });

  it('descartar a foto libera encerrar sem km', async () => {
    const { container, cofre, fotos } = await chegarNaSaida();
    await fotografarPainel(container);
    clicar('Descartar: Foto do painel');
    clicar('Confirmar e descartar: Foto do painel');
    expect(painel().queryByRole('img')).toBeNull();
    clicar(SEM_KM);
    expect(tipos(await esperarNaFila(cofre, 2))).toEqual(['visita_aberta', 'visita_encerrada']);
    expect(fotos.fotos()).toEqual([]);
  });
});

describe('SAA-267 · km e foto da chegada', () => {
  it('recarregar devolve os dois, e o check-in os leva e apaga o rascunho', async () => {
    const antes = await abrirChegada();
    escrever(KM_INICIAL, '84.212');
    await fotografarPainel(antes.container);
    cleanup();
    const { cofre, fotos } = await abrirChegada();
    conferir(KM_INICIAL, '84.212');
    expect(painel().getByRole('img')).toBeDefined();
    clicar('Fazer check-in');
    const [aberta] = await esperarNaFila(cofre, 1);
    expect(aberta).toMatchObject({ tipo: 'visita_aberta', payload: { kmInicial: 84212 } });
    await screen.findByRole('button', { name: 'Ir para a saída' });
    expect(fotos.fotos()).toMatchObject([{ eventoId: aberta?.id, jpegBase64: 'AAAA' }]);
    expect(rascunhos()).toEqual([]);
  });

  it('sem GPS o check-in não acontece e o que foi digitado continua', async () => {
    desligarGps();
    await abrirChegada();
    escrever(KM_INICIAL, '500');
    clicar('Fazer check-in');
    await screen.findByText(/Ligue a localização/);
    cleanup();
    await abrirChegada();
    conferir(KM_INICIAL, '500');
  });

  it('outra pessoa não vê', async () => {
    await abrirChegada();
    escrever(KM_INICIAL, '500');
    cleanup();
    await abrirChegada('outra-pessoa');
    conferir(KM_INICIAL, '');
  });
});

describe('SAA-267 · rascunho que só cabe na memória', () => {
  beforeEach(() => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('sem espaço');
    });
  });

  it('continua vivo ao sair do campo e voltar, e segura o fechamento lá fora', async () => {
    const { roteador } = await abrirChegada();
    clicar('Fazer check-in');
    fireEvent.click(await screen.findByRole('button', { name: COCHO }));
    escrever('Quanto mediu?', '22,5');
    const caminho = roteador.state.location.pathname;
    await roteador.navigate('/fora');
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: COCHO })).toBeNull();
    });
    const fechar = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(fechar);
    expect(fechar.defaultPrevented).toBe(true);
    await roteador.navigate(caminho);
    fireEvent.click(await screen.findByRole('button', { name: COCHO }));
    conferir('Quanto mediu?', '22,5');
  });

  it('sair da conta avisa antes e apaga da memória', async () => {
    const { roteador } = await abrirChegada();
    escrever(KM_INICIAL, '500');
    await roteador.navigate(`/campo/${I.fazenda}/menu`);
    expect(await screen.findByText(/só está na memória. Se sair, isso se perde/)).toBeDefined();
    clicar('Sair');
    await waitFor(() => {
      expect(roteador.state.location.pathname).toBe('/entrar');
    });
    const fechar = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(fechar);
    expect(fechar.defaultPrevented).toBe(false);
  });
});
