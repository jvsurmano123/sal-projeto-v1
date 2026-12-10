import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';
import { paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';
import { PASTOS_DE_EXEMPLO } from '../../../plataforma/exemplo/pastagem/pastos.ts';

const BASE = '/fazendas/fazenda-exemplo';

async function abrir(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
}

describe('E7 · T-230 · mapa pinta cada pasto pelo indicador escolhido (D-203)', () => {
  it('pinta por lotação com legenda que tem cor e palavra, e troca para invasoras', async () => {
    await abrir('mapa', 'Mapa e pastos');

    const legendaDaLotacao = within(screen.getByRole('list', { name: 'Legenda de Lotação × suporte' }));
    expect(legendaDaLotacao.getByText('Dentro do suporte')).toBeTruthy();
    expect(legendaDaLotacao.getByText('Acima do suporte')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Pintar por'), { target: { value: 'invasoras' } });

    const legendaDasInvasoras = within(screen.getByRole('list', { name: 'Legenda de Invasoras' }));
    expect(legendaDasInvasoras.getByText('Baixa (0–1)')).toBeTruthy();
    expect(legendaDasInvasoras.getByText('Alta (4–5)')).toBeTruthy();
  });

  it('D-959 · não carrega a camada do OpenStreetMap: o fundo é o desenho dos pastos', async () => {
    await abrir('mapa', 'Mapa e pastos');

    expect(screen.getByRole('region', { name: 'Mapa base' })).toBeTruthy();
    expect(screen.getByText('Desenho dos pastos')).toBeTruthy();
    expect(screen.queryByText(/OpenStreetMap/)).toBeNull();
  });
});

describe('E7 · T-235 · áreas integradas e chuva gravam (D-096, D-104)', () => {
  it('mostra o cadastro da área integrada e o registro da chuva, sem instrução para ação inexistente', async () => {
    await abrir('areas-e-chuva', 'Áreas integradas e chuva');

    expect(screen.getByRole('region', { name: 'Nova área integrada' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Gravar área integrada' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Registrar chuva' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Gravar chuva' })).toBeTruthy();
    expect(screen.queryByText(/Cadastre um na aba Cadastro/)).toBeNull();
  });
});

describe('E7 · T-236 · análise de pastagens sem avaliação aparece como "sem base" (D-043)', () => {
  it('com pastos sem avaliação, a análise diz sem base e não mostra zero', async () => {
    const semAvaliacao = PASTOS_DE_EXEMPLO.map((pasto) => ({
      ...pasto,
      perfilDeInvasoras: 'sem base',
      nivelDeInfestacao: 0,
      condicao: 'media' as const,
    }));
    const paginaDoCliente = {
      ...paginaDoClienteDeExemplo,
      pastagem: {
        ...paginaDoClienteDeExemplo.pastagem,
        analise: () =>
          Promise.resolve({
            ok: true as const,
            valor: {
              origem: 'exemplo' as const,
              conteudo: {
                pastos: semAvaliacao,
                faixasDaEficiencia: { boa: 80, media: 60 },
                eficienciaDeArea: null,
                semAvaliacao: true,
              },
            },
          }),
      },
    };
    abrirComoPapel('consultor', `${BASE}/analise-de-pastagens`, { paginaDoCliente });
    expect(await screen.findByRole('heading', { level: 2, name: 'Análise de pastagens' })).toBeTruthy();
    expect(await screen.findByText(/Sem base: a escala de invasoras/)).toBeTruthy();
    expect(screen.getByText(/Sem base: ainda não há área total para calcular a eficiência/)).toBeTruthy();
  });
});
