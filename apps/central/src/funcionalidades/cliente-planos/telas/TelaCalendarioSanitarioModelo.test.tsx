import type { DadosDoCalendarioSanitarioDaTelaDePlanos } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';

type ModeloDoCalendario = { readonly id: string; readonly nome: string; readonly origem: string };

const CALENDARIO: DadosDoCalendarioSanitarioDaTelaDePlanos = {
  ano: 2027,
  revisao: 5,
  produtos: [{ id: 'p1', nome: 'Vacina aftosa' }],
  titulo: 'Calendário sanitário 2027',
  versaoPublicada: 1,
  modeloDeBase: 'próprio',
  substitui: 'v1',
  vigenteDesde: '03/12/2026',
  epocas: ['aguas', 'aguas', 'aguas', 'seca', 'seca', 'seca', 'seca', 'seca', 'seca', 'aguas', 'aguas', 'aguas'],
  categorias: [{ id: 'c1', nome: 'Garrotes', detalhe: '', celulas: Array.from({ length: 12 }, () => null) }],
  modelos: [],
};

function abrirComModelos(modelos: ReadonlyArray<ModeloDoCalendario>) {
  const paginaDoCliente = {
    ...paginaDoClienteDeExemplo,
    planos: {
      ...paginaDoClienteDeExemplo.planos,
      calendarioSanitario: () =>
        Promise.resolve(sucesso({ origem: 'real' as const, conteudo: { ...CALENDARIO, modelos } })),
    },
  };
  abrirComoPapel('consultor', '/fazendas/fazenda-exemplo/calendario-sanitario', { paginaDoCliente });
}

describe('T-241 · calendário sanitário a partir do modelo publicado (D-130, D-132)', () => {
  it('sem modelo publicado, o diálogo diz que ainda não há modelo e não inventa exemplo', async () => {
    abrirComModelos([]);
    fireEvent.click(await screen.findByRole('button', { name: /Aplicar modelo/ }));
    const dialogo = screen.getByRole('dialog');
    expect(
      within(dialogo).getByText('Nenhum modelo sanitário publicado ainda. Aplique um modelo quando a Máxima publicar.'),
    ).toBeTruthy();
    expect(within(dialogo).queryByRole('combobox')).toBeNull();
    expect(within(dialogo).getByRole('button', { name: 'Aplicar ao rascunho' }).hasAttribute('disabled')).toBe(true);
  });

  it('com modelo publicado, o diálogo lista o modelo com a origem', async () => {
    abrirComModelos([{ id: 'brucelose', nome: 'Brucelose (B19)', origem: 'Padrão Máxima v1' }]);
    fireEvent.click(await screen.findByRole('button', { name: /Aplicar modelo/ }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByRole('option', { name: 'Brucelose (B19) (Padrão Máxima v1)' })).toBeTruthy();
    expect(
      within(dialogo).queryByText(
        'Nenhum modelo sanitário publicado ainda. Aplique um modelo quando a Máxima publicar.',
      ),
    ).toBeNull();
  });

  it('aplicar um modelo sem item vinculado a produto não inventa célula na grade', async () => {
    abrirComModelos([{ id: 'brucelose', nome: 'Brucelose (B19)', origem: 'Padrão Máxima v1' }]);
    fireEvent.click(await screen.findByRole('button', { name: /Aplicar modelo/ }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Aplicar ao rascunho' }));
    expect(
      within(dialogo).getByText(
        'Nenhuma célula entrou no rascunho. O modelo publicado ainda não traz item com produto vinculado.',
      ),
    ).toBeTruthy();
  });
});
