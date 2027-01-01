import { usuarioDoCampo } from '@central/dominio/testes';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../testes/renderizarNoCampo.tsx';

const TITULO = 'Esta fazenda não está na sua conta';
const deOutraFazenda = { ...usuarioDoCampo('capataz'), vinculos: [] };

describe('SAA-263 · abertura das telas da fazenda', () => {
  it.each(['pronto', 'estoque', 'pendencias', ''])('"%s" sem a fazenda na conta', async (tela) => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/${tela}`, usuario: deOutraFazenda });
    expect(await screen.findByText(TITULO)).toBeTruthy();
    expect(document.body.textContent).not.toContain('Garrotes');
    expect(screen.getByRole('button', { name: 'Ver minhas fazendas' })).toBeTruthy();
  });

  it('com a fazenda na conta', async () => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}/pendencias`, perfil: 'capataz' });
    expect(await screen.findByText('Pendências de envio')).toBeTruthy();
    expect(screen.queryByText(TITULO)).toBeNull();
  });
});
