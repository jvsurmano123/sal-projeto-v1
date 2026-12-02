import { criarPanDaFazendaExemploEmMemoria } from '@central/aplicacao/testes';
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { abrirPan, abrirPanSemeado, celula, digitar, PLANO_DO_EXEMPLO, semearPan } from './panDeTeste.tsx';
import { prancheta as pranchetaDaEntrega } from './TelaEntregaDoPan.tsx';

configure({ asyncUtilTimeout: 5000 });
vi.setConfig({ testTimeout: 20_000 });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function publicarPelaTela(versao: number) {
  fireEvent.click(screen.getByRole('button', { name: `Publicar v${String(versao)}` }));
  const resumo = await screen.findByRole('dialog', { name: `Publicar o PAN 2027 · v${String(versao)}?` });
  fireEvent.click(within(resumo).getByRole('button', { name: `Publicar v${String(versao)}` }));
  await screen.findByText(`PAN 2027 · v${String(versao)} publicado. Vale a partir de hoje.`);
}

function usarTelaDeCelular() {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

describe('T-294 · D-724 · histórico e versões', () => {
  it('lista a versão vigente com o dia em que passou a valer e o rascunho por cima', async () => {
    await abrirPanSemeado();
    await publicarPelaTela(1);
    digitar('Garrote · jan · g/cab/dia', '120');
    await screen.findByText('Rascunho · 1 alteração');

    fireEvent.click(screen.getByRole('button', { name: 'Histórico e versões' }));

    const historico = await screen.findByRole('dialog', { name: 'PAN 2027' });
    expect(within(historico).getByText('v2 · rascunho')).toBeTruthy();
    expect(within(historico).getByText('v1 · publicada 02/12/2026 · vigente')).toBeTruthy();
    expect(within(historico).getByText('Publicado v1')).toBeTruthy();
    fireEvent.keyDown(historico, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('primeiro PAN: só o rascunho, ainda sem versão publicada', async () => {
    await abrirPanSemeado();

    fireEvent.click(screen.getByRole('button', { name: 'Histórico e versões' }));

    const historico = await screen.findByRole('dialog', { name: 'PAN 2027' });
    expect(within(historico).getByText('Primeiro PAN da fazenda: ainda sem versão publicada.')).toBeTruthy();
  });
});

describe('T-291 · D-724 · o que mudou no resumo de publicar', () => {
  it('lista as células alteradas e junta os meses seguidos com a mesma mudança', async () => {
    await abrirPanSemeado();
    await publicarPelaTela(1);
    digitar('Garrote · jan · g/cab/dia', '120');
    await screen.findByText('Rascunho · 1 alteração');
    digitar('Garrote · fev · g/cab/dia', '120');
    await screen.findByText('Rascunho · 2 alterações');

    fireEvent.click(screen.getByRole('button', { name: 'Publicar v2' }));

    const resumo = await screen.findByRole('dialog', { name: 'Publicar o PAN 2027 · v2?' });
    expect(within(resumo).getByText('O que mudou')).toBeTruthy();
    expect(within(resumo).getByText('Garrote · jan–fev: Mineral M 100 → 120 g')).toBeTruthy();
  });

  it('o primeiro PAN não tem o que comparar e não mostra "O que mudou"', async () => {
    await abrirPanSemeado();

    fireEvent.click(screen.getByRole('button', { name: 'Publicar v1' }));

    const resumo = await screen.findByRole('dialog', { name: 'Publicar o PAN 2027 · v1?' });
    expect(within(resumo).queryByText('O que mudou')).toBeNull();
  });
});

describe('T-293 · entregar leva ao caminho da entrega (o PDF é a issue 355)', () => {
  it('sem versão publicada não há o que entregar', async () => {
    await abrirPanSemeado();

    expect(screen.queryByRole('link', { name: /Entregar/ })).toBeNull();
  });

  it('com a v1 publicada, "Entregar v1" abre a entrega da versão e volta ao PAN', async () => {
    await abrirPanSemeado();
    await publicarPelaTela(1);

    fireEvent.click(await screen.findByRole('link', { name: 'Entregar v1' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Entregar o PAN 2027 · v1' })).toBeTruthy();
    expect(pranchetaDaEntrega).toBe('T-293');
    fireEvent.click(screen.getByRole('link', { name: 'Voltar ao PAN' }));
    await screen.findByRole('table', { name: /Grade do PAN 2027/ });
  });
});

describe('D-210 · exportar a grade do PAN', () => {
  it('baixa a planilha com a grade e o consumo por suplemento × mês', async () => {
    const criar = vi.fn<(arquivo: Blob) => string>(() => 'blob:pan');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: criar, revokeObjectURL: vi.fn() }));
    const clicar = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    await abrirPanSemeado();

    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }));

    expect(clicar).toHaveBeenCalledTimes(1);
    const link = clicar.mock.contexts[0];
    expect(link instanceof HTMLAnchorElement && link.download).toBe('PAN-2027-rascunho.csv');
    const arquivo = criar.mock.calls[0]?.[0];
    const texto = (await arquivo?.text()) ?? '';
    expect(texto).toContain('Garrote;g/cab/dia;100;100;;;;;;;;;;');
    expect(texto).toContain('Garrote;suplemento;Mineral M;Mineral M;sem suplementação');
    expect(texto).toContain('Mineral M;kg;1.221,4;');
  });
});

describe('T-220 · células sem plano seguidas viram uma caixa só', () => {
  it('três meses sem plano com as mesmas cabeças mostram uma caixa e cada mês continua editável', async () => {
    await abrirPanSemeado((categoria, mes) =>
      categoria === 'garrote' && mes >= 3 && mes <= 5 ? { tipo: 'vazia' } : PLANO_DO_EXEMPLO(categoria, mes),
    );

    const caixa = screen.getByText('✕ sem plano · 250 cab').closest('[role="cell"]');
    expect(caixa?.getAttribute('aria-colspan')).toBe('3');
    expect(celula('Garrote · abr · g/cab/dia')).toBeTruthy();

    digitar('Garrote · mar · g/cab/dia', '100');

    await waitFor(() => {
      const restante = screen.getByText('✕ sem plano · 250 cab').closest('[role="cell"]');
      expect(restante?.getAttribute('aria-colspan')).toBe('2');
    });
    expect(celula('Garrote · mar · g/cab/dia').value).toBe('100');
  });
});

describe('D-300 · spec 0006 (P-02) · prévia do que o app usa hoje no primeiro PAN', () => {
  it('mostra por categoria as cabeças, os lotes, o suplemento em uso e o g/cab/dia que entra no PAN', async () => {
    abrirPan();

    const previa = await screen.findByRole('table', { name: 'Prévia do uso atual por categoria' });
    const garrote = within(previa).getByRole('rowheader', { name: 'Garrote' }).closest('[role="row"]');
    if (!(garrote instanceof HTMLElement)) throw new Error('linha do Garrote não encontrada');
    expect(garrote.textContent).toBe('Garrote2502 lotesMineral M100');
    expect(within(previa).getByText('nenhum suplemento no lote')).toBeTruthy();
    expect(within(previa).getByText('fica em branco para você escolher')).toBeTruthy();
  });
});

describe('D-843 · celular: uma categoria por vez, meses em lista vertical', () => {
  it('mostra a primeira categoria com os 12 meses e as épocas, e troca com as setas', async () => {
    usarTelaDeCelular();
    abrirPan({ pan: await semearPan(criarPanDaFazendaExemploEmMemoria()) });

    const lista = await screen.findByRole('table', { name: 'PAN 2027 · Garrote mês a mês' });
    expect(within(lista).getAllByRole('rowheader')).toHaveLength(12);
    expect(within(lista).getAllByText(/Águas|Seca/).length).toBeGreaterThan(0);
    expect(screen.getByText('1 de 3 categorias · 250 cab')).toBeTruthy();
    expect(screen.queryByRole('table', { name: /Grade do PAN/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Próxima categoria' }));

    expect(await screen.findByRole('table', { name: 'PAN 2027 · Vaca com cria mês a mês' })).toBeTruthy();
    expect(celula('Vaca com cria · jan · g/cab/dia').value).toBe('80');
  });

  it('valor inválido marca o mês, explica embaixo e conta no título da categoria', async () => {
    usarTelaDeCelular();
    abrirPan({ pan: await semearPan(criarPanDaFazendaExemploEmMemoria()) });
    await screen.findByRole('table', { name: 'PAN 2027 · Garrote mês a mês' });

    digitar('Garrote · jul · g/cab/dia', '12,5');

    expect(await screen.findByText('✕ “12,5” não vale. Use um número inteiro de 1 a 5.000 g/cab/dia.')).toBeTruthy();
    expect(screen.getByText('· 1 inválida')).toBeTruthy();
    expect(celula('Garrote · jul · g/cab/dia').getAttribute('aria-invalid')).toBe('true');
  });
});
