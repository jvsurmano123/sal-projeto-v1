import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { comprimirParaJpeg } from '../../../componentes/fotoDoCelular.ts';
import { abrir, esperarNaFila, I } from '../../rotina/testes/apoio.ts';
import { ACAO_FEITA, consultor, desligarGps, ligarGps, pacoteDaVisita, preparoCru } from './preparoDeTeste.ts';

vi.mock('../../../componentes/fotoDoCelular.ts', () => ({ comprimirParaJpeg: vi.fn() }));

const FOTO_GRANDE = 'A'.repeat(2_600_000);
const COCHO = /Espaço de cocho/;
const OUTRO = /Cocho limpo/;
const opcoes = () => ({
  usuario: consultor('consultor_responsavel'),
  pacote: pacoteDaVisita({ preparo: preparoCru() }),
});
const clicar = (nome: string | RegExp) => fireEvent.click(screen.getByRole('button', { name: nome }));
const escrever = (rotulo: string, value: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
const valorDe = (rotulo: string) => {
  const campo = screen.getByLabelText(rotulo);
  return campo instanceof HTMLInputElement || campo instanceof HTMLTextAreaElement ? campo.value : null;
};

async function chegar() {
  const aberta = await abrir('visita/nova', opcoes());
  fireEvent.click(await screen.findByRole('button', { name: 'Fazer check-in' }));
  await screen.findByRole('button', { name: 'Ir para a saída' });
  const { cofre } = aberta;
  const caminho = aberta.roteador.state.location.pathname.replace(`/campo/${I.fazenda}/`, '');
  return { ...aberta, cofre, caminho };
}

async function recarregar({ cofre, caminho }: Awaited<ReturnType<typeof chegar>>, usuarioId: string = I.usuario) {
  const fila = await cofre.lerFila(I.fazenda);
  cleanup();
  const base = opcoes();
  const nova = await abrir('visita', { ...base, usuario: { ...base.usuario, id: usuarioId } });
  await screen.findByRole('link', { name: 'Abrir visita avulsa' });
  for (const item of fila) await nova.cofre.enfileirar({ ...item, autorId: usuarioId });
  await nova.roteador.navigate(`/campo/${I.fazenda}/${caminho}`);
  await screen.findByRole('button', { name: 'Ir para a saída' });
  return nova;
}

function responder() {
  clicar(COCHO);
  escrever('Quanto mediu?', '22,5');
  escrever('O que você viu (opcional)', 'Disputa de manhã');
  fireEvent.click(screen.getByRole('radio', { name: 'Problema' }));
}

function conferirResposta() {
  expect(valorDe('Quanto mediu?')).toBe('22,5');
  expect(valorDe('O que você viu (opcional)')).toBe('Disputa de manhã');
  expect(screen.getByRole('radio', { name: 'Problema' }).getAttribute('aria-checked')).toBe('true');
}

async function fotografar(container: HTMLElement, jpeg: string) {
  vi.mocked(comprimirParaJpeg).mockResolvedValue(jpeg);
  const camera = container.querySelector('li input[type="file"]');
  if (camera === null) throw new Error('faltou a câmera do item');
  fireEvent.change(camera, { target: { files: [new File(['x'], 'f.jpg', { type: 'image/jpeg' })] } });
  await screen.findByRole('img');
}

const naoSalvoEm = (nome: RegExp) => within(screen.getByRole('button', { name: nome })).queryByText('Não salvo');

beforeEach(() => {
  window.localStorage.clear();
  ligarGps();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
  desligarGps();
});

describe('SAA-267 · o que foi digitado antes de salvar não some', () => {
  it('trocar de item guarda o rascunho, marca o item e devolve tudo', async () => {
    const { cofre } = await chegar();
    responder();
    clicar(OUTRO);
    expect(naoSalvoEm(COCHO)).not.toBeNull();
    expect(naoSalvoEm(OUTRO)).toBeNull();
    clicar(COCHO);
    conferirResposta();
    expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
  });

  it('recarregar devolve resposta e foto, e salvar apaga o rascunho', async () => {
    const aberta = await chegar();
    responder();
    await fotografar(aberta.container, 'AAAA');
    const nova = await recarregar(aberta);
    expect(naoSalvoEm(COCHO)).not.toBeNull();
    expect(screen.getByText('Falta salvar: resposta, foto')).toBeDefined();
    clicar(COCHO);
    conferirResposta();
    clicar('Salvar item');
    const salvo = (await esperarNaFila(nova.cofre, 2)).at(-1);
    expect(salvo).toMatchObject({ payload: { observacao: 'Disputa de manhã', quantidadeDeFotos: 1 } });
    expect(nova.fotos.fotos()).toMatchObject([{ jpegBase64: 'AAAA', latitude: -15.5 }]);
    await waitFor(() => {
      expect(naoSalvoEm(COCHO)).toBeNull();
    });
    expect(Object.keys(window.localStorage).filter((chave) => chave.includes('rascunho'))).toEqual([]);
  });

  it('outra pessoa no mesmo aparelho não vê o rascunho', async () => {
    const aberta = await chegar();
    responder();
    await recarregar(aberta, 'outra-pessoa');
    expect(naoSalvoEm(COCHO)).toBeNull();
    clicar(COCHO);
    expect(valorDe('Quanto mediu?')).toBe('');
    await recarregar(aberta);
    clicar(COCHO);
    conferirResposta();
  });

  it('voltar ao que já estava salvo tira a marca', async () => {
    await chegar();
    clicar(COCHO);
    escrever('Quanto mediu?', '2');
    escrever('Quanto mediu?', '');
    clicar(COCHO);
    expect(naoSalvoEm(COCHO)).toBeNull();
  });

  it('sem espaço no aparelho segue em memória, avisa e segura o fechamento', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('sem espaço');
    });
    const { container } = await chegar();
    responder();
    await fotografar(container, 'AAAA');
    expect(screen.getByText(/Salve antes de fechar o aplicativo/)).toBeDefined();
    clicar(OUTRO);
    clicar(COCHO);
    conferirResposta();
    expect(screen.getByRole('img')).toBeDefined();
    const fechar = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(fechar);
    expect(fechar.defaultPrevented).toBe(true);
  });

  it('foto que não cabe no rascunho fica viva na tela e avisa', async () => {
    const { container } = await chegar();
    clicar(COCHO);
    await fotografar(container, FOTO_GRANDE);
    expect(screen.getByText(/Salve antes de fechar o aplicativo/)).toBeDefined();
    clicar(COCHO);
    expect(naoSalvoEm(COCHO)).not.toBeNull();
    clicar(COCHO);
    expect(screen.getByRole('img')).toBeDefined();
  });
});

describe('SAA-267 · a saída não deixa nada para trás', () => {
  it('diz o que falta, leva de volta ao item e só encerra depois de salvar', async () => {
    const { cofre } = await chegar();
    responder();
    clicar('Ir para a saída');
    const falta = within(await screen.findByRole('region', { name: 'Falta salvar' }));
    expect(falta.getByText(COCHO)).toBeDefined();
    escrever('Km final do veículo', '900');
    expect(screen.getByRole('button', { name: /Salve ou descarte/ }).getAttribute('aria-disabled')).toBe('true');
    expect(screen.queryByRole('button', { name: /Encerrar sem km/ })).toBeNull();
    fireEvent.click(falta.getByRole('link', { name: /Voltar e salvar/ }));
    await screen.findByRole('button', { name: 'Salvar item' });
    conferirResposta();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: COCHO }));
    clicar('Salvar item');
    await esperarNaFila(cofre, 2);
    clicar('Ir para a saída');
    await screen.findByLabelText('Km final do veículo');
    expect(valorDe('Km final do veículo')).toBe('900');
    expect(screen.queryByRole('region', { name: 'Falta salvar' })).toBeNull();
    clicar(/Encerrar sem km/);
    expect((await esperarNaFila(cofre, 4)).at(-1)?.tipo).toBe('visita_encerrada');
    await waitFor(() => {
      expect(Object.keys(window.localStorage).filter((chave) => chave.includes('rascunho'))).toEqual([]);
    });
  });

  it('descartar pede confirmação e libera o encerramento', async () => {
    await chegar();
    responder();
    clicar('Ir para a saída');
    fireEvent.click(await screen.findByRole('button', { name: /^Descartar: Espaço de cocho/ }));
    expect(screen.getByRole('region', { name: 'Falta salvar' })).toBeDefined();
    clicar(/^Confirmar e descartar: Espaço de cocho/);
    expect(screen.queryByRole('region', { name: 'Falta salvar' })).toBeNull();
    expect(screen.getByRole('button', { name: /Encerrar sem km/ })).toBeDefined();
  });

  it('salvar o item não apaga a ação começada', async () => {
    const { cofre } = await chegar();
    responder();
    clicar('Gerar ação');
    escrever('O que fazer', 'Aumentar o cocho');
    clicar('Salvar item');
    await esperarNaFila(cofre, 2);
    expect(await screen.findByText('Falta salvar: ação começada')).toBeDefined();
    clicar(COCHO);
    expect(valorDe('O que fazer')).toBe('Aumentar o cocho');
  });

  it('a observação geral e o motivo de reabrir voltam e aparecem na saída', async () => {
    const aberta = await chegar();
    fireEvent.change(screen.getByRole('textbox', { name: 'Observação' }), { target: { value: 'Equipe nova' } });
    clicar('Não está: reabrir Limpar os cochos');
    escrever('Por que reabrir?', 'Faltou um lado');
    clicar('Antes de entrar');
    expect(within(screen.getByRole('region', { name: 'Antes de entrar' })).getByText('Não salvo')).toBeDefined();
    const nova = await recarregar(aberta);
    expect(screen.getByRole('textbox', { name: 'Observação' })).toHaveProperty('value', 'Equipe nova');
    expect(valorDe('Por que reabrir?')).toBe('Faltou um lado');
    clicar('Ir para a saída');
    const falta = within(await screen.findByRole('region', { name: 'Falta salvar' }));
    expect(falta.getByText('Limpar os cochos')).toBeDefined();
    fireEvent.click(falta.getByRole('link', { name: 'Voltar e salvar: Observação da visita' }));
    const observacao = await screen.findByRole('textbox', { name: 'Observação' });
    expect(document.activeElement).toBe(observacao);
    clicar('Salvar observação');
    clicar('Reabrir ação: Limpar os cochos');
    await esperarNaFila(nova.cofre, 3);
    expect((await nova.cofre.lerFila(I.fazenda)).at(-1)?.lancamento.payload).toMatchObject({ acaoId: ACAO_FEITA });
    clicar('Ir para a saída');
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Falta salvar' })).toBeNull();
    });
  });
});
