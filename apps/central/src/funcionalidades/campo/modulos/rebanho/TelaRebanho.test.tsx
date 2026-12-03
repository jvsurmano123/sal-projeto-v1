import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { BASE, esperarTela, I, renderizarNoCampo } from './auxiliaresDoRebanhoTeste.tsx';

describe('T-540 · menu do rebanho', () => {
  it('lista os lançamentos e os lotes do retiro com as cabeças', async () => {
    await renderizarNoCampo({ caminho: BASE, perfil: 'gerente' });
    await esperarTela('Rebanho');
    const menu = screen.getByRole('navigation', { name: 'Lançamentos do rebanho' });
    for (const nome of [
      'Nascimento',
      'Morte',
      'Transferência',
      'Pesagem',
      'Desmama e categoria',
      'Compra, venda e abate',
    ]) {
      expect(menu.textContent).toContain(nome);
    }
    const lotes = screen.getByRole('region', { name: 'Lotes do retiro' });
    expect(lotes.textContent).toContain('Garrotes');
    expect(lotes.textContent).toContain('Vacas');
    expect(lotes.textContent).toContain('sem pesagem');
  });

  it('vaqueiro não vê compra, venda e abate e sabe que a transferência vira pedido', async () => {
    await renderizarNoCampo({ caminho: BASE, perfil: 'vaqueiro' });
    await esperarTela('Rebanho');
    const menu = screen.getByRole('navigation', { name: 'Lançamentos do rebanho' });
    expect(menu.textContent).not.toContain('Compra, venda e abate');
    expect(menu.textContent).toContain('Transferência');
    expect(document.body.textContent).toContain('vira pedido para aprovação');
  });

  it('vaqueiro que chega por link em compra, venda e abate vê que não tem permissão', async () => {
    await renderizarNoCampo({ caminho: `${BASE}/compra-venda-abate`, perfil: 'vaqueiro' });
    expect(await screen.findByText('Sem permissão')).toBeTruthy();
  });

  it('mostra o contador de sugestões de categoria pela idade', async () => {
    const base = pacoteDoCampoDeTeste({ versoes: {} });
    const [vacas, garrotes, ...resto] = base.lotes;
    if (vacas === undefined || garrotes === undefined) throw new Error('lotes de teste');
    const velhos = garrotes.composicao.map((linha) => ({ ...linha, era: '2024-10-01' }));
    const pacote = { ...base, lotes: [vacas, { ...garrotes, composicao: velhos }, ...resto] };
    await renderizarNoCampo({ caminho: BASE, perfil: 'gerente', pacote });
    await esperarTela('Rebanho');
    expect(screen.getByRole('link', { name: /Desmama e categoria/ }).textContent).toContain('1 a fazer');
    expect(I.loteGarrotes).toBeTruthy();
  });
});
