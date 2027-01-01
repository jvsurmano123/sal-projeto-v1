import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../testes/renderizarNoCampo.tsx';

describe('T-500 · grade de módulos por perfil (D-058)', () => {
  it('suplementador vê batida e estoque e não vê rebanho', async () => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}`, perfil: 'suplementador' });
    const grade = await screen.findByRole('navigation', { name: 'Módulos do campo' });
    expect(grade.textContent).toContain('Batida');
    expect(grade.textContent).toContain('Estoque');
    expect(grade.textContent).not.toContain('Rebanho');
  });

  it('vaqueiro vê rebanho e não vê estoque', async () => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}`, perfil: 'vaqueiro' });
    const grade = await screen.findByRole('navigation', { name: 'Módulos do campo' });
    expect(grade.textContent).toContain('Rebanho');
    expect(grade.textContent).not.toContain('Estoque');
  });

  it('D-716 · com a exceção desligada, o módulo some da grade mesmo com o perfil lido do cache', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}`,
      perfil: 'vaqueiro',
      excecoes: { lancar_rebanho: 'desliga' },
    });
    const grade = await screen.findByRole('navigation', { name: 'Módulos do campo' });
    expect(grade.textContent).not.toContain('Rebanho');
    expect(grade.textContent).toContain('Pasto');
  });

  it('D-716 · ligar a exceção mostra o módulo que o perfil não veria', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}`,
      perfil: 'vaqueiro',
      excecoes: { lancar_batida: 'liga' },
    });
    const grade = await screen.findByRole('navigation', { name: 'Módulos do campo' });
    expect(grade.textContent).toContain('Batida');
  });

  it('T-501 · com sinal e sem nada na fila a faixa diz tudo enviado', async () => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}`, online: true });
    expect(await screen.findByText('Tudo enviado')).toBeTruthy();
  });

  it('D-733 · sem sinal e sem nada na fila a faixa diz que está sem sinal', async () => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}` });
    expect(await screen.findByText('Sem sinal · nada para enviar')).toBeTruthy();
  });

  it.each([
    [true, 'Baixar dados de hoje'],
    [false, 'Sem sinal: conecte para baixar'],
  ])('aparelho sem dados, com internet %s, oferece "%s"', async (online, name) => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}`, pacote: null, online });
    expect(await screen.findByText('O aparelho ainda não tem os dados da fazenda')).toBeTruthy();
    expect(await screen.findByRole('button', { name })).toBeTruthy();
  });
});

describe('SAA-24 · T-500 · grade do campo, ações de apoio e topo fixo', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(`central:campo:retiro:${I.fazenda}`, I.retiroNorte);
  });
  it('grade em CSS grid 2/3 colunas traz só módulos; utilitários ficam em Ações de apoio >= 56px', async () => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}`, perfil: 'capataz', retiros: [I.retiroNorte] });
    const modulos = await screen.findByRole('navigation', { name: 'Módulos do campo' });
    expect(modulos.className).toContain('grid');
    expect(modulos.className).toContain('grid-cols-2');
    expect(modulos.className).toContain('min-[380px]:grid-cols-3');
    expect(modulos.textContent).toContain('Distribuição');
    expect(modulos.textContent).not.toContain('Sincronizar');
    expect(modulos.textContent).not.toContain('Como fazer');
    const contador = within(modulos)
      .getAllByText('1')
      .find((elemento) => elemento.getAttribute('aria-hidden') === 'true');
    expect(contador?.className).toContain('text-base');
    expect(contador?.className).toContain('h-7 min-w-7');
    const apoio = screen.getByRole('navigation', { name: 'Ações de apoio' });
    expect(apoio.textContent).toContain('Sincronizar');
    expect(apoio.textContent).toContain('Como fazer');
    for (const item of within(apoio).getAllByRole('link')) expect(item.className).toContain('min-h-14');
  });
  it('sem sinal, "Como fazer" fica tracejado, com "só online" 16px, aria-disabled e sem navegar', async () => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}`, perfil: 'capataz', retiros: [I.retiroNorte] });
    const apoio = await screen.findByRole('navigation', { name: 'Ações de apoio' });
    const comoFazer = within(apoio)
      .getByText(/Como fazer/)
      .closest('[aria-disabled="true"]');
    if (!(comoFazer instanceof HTMLElement)) throw new Error('Como fazer deveria estar desabilitado offline');
    expect(comoFazer.hasAttribute('href')).toBe(false);
    expect(comoFazer.className).toContain('border-dashed');
    expect(within(comoFazer).getByText('só online').className).toContain('text-base');
    expect(
      within(apoio)
        .getByRole('link', { name: /Sincronizar/ })
        .getAttribute('href'),
    ).toBe(`/campo/${I.fazenda}/pendencias`);
  });
  it('com sinal, "Como fazer" navega e não mostra "só online"', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}`,
      perfil: 'capataz',
      retiros: [I.retiroNorte],
      online: true,
    });
    const apoio = await screen.findByRole('navigation', { name: 'Ações de apoio' });
    expect(
      within(apoio)
        .getByRole('link', { name: /Como fazer/ })
        .getAttribute('href'),
    ).toBe(`/campo/${I.fazenda}/como-fazer`);
    expect(apoio.textContent).not.toContain('só online');
  });
  it('cabeçalho e T-501 compartilham bloco sticky; voz tem safe-area e subtítulo usa 16px', async () => {
    const tela = await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}`,
      perfil: 'capataz',
      retiros: [I.retiroNorte],
      online: true,
    });
    const topo = (await screen.findByText('Tudo enviado')).closest('.sticky');
    expect(topo?.className).toContain('top-0');
    expect(topo?.contains(screen.getByRole('banner'))).toBe(true);
    const voz = screen.getByRole('link', { name: /Lançar falando/ });
    expect(voz.className).toContain('env(safe-area-inset-bottom)');
    expect(voz.className).toContain('min-h-16');
    tela.unmount();
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/distribuicao`,
      perfil: 'capataz',
      retiros: [I.retiroNorte],
    });
    expect((await screen.findByText(/Retiro Norte · /)).className).toContain('text-base');
  });
  it('o foco não se esconde sob o topo fixo: a folga vai no viewport e é desfeita ao sair', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    document.documentElement.style.scrollPaddingTop = '4px';
    const tela = await renderizarNoCampo({ caminho: `/campo/${I.fazenda}`, retiros: [I.retiroNorte] });
    await screen.findByRole('navigation', { name: 'Ações de apoio' });
    expect(document.documentElement.style.scrollPaddingTop).toBe('0px');
    tela.unmount();
    expect(document.documentElement.style.scrollPaddingTop).toBe('4px');
    document.documentElement.style.scrollPaddingTop = '';
    vi.unstubAllGlobals();
  });
});
