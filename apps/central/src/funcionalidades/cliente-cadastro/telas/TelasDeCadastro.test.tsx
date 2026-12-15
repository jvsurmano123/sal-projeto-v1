import type { CanalDaGestao } from '@central/aplicacao';
import { sucesso } from '@central/dominio';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';
import { ESTRUTURA_DE_EXEMPLO, paginaDoClienteDeExemplo } from '../../../app/composicaoDeExemplo';

const BASE = '/fazendas/fazenda-exemplo';

async function abrir(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
}

describe('T-280 · estrutura', () => {
  it('mostra retiros e pastos, filtra por retiro e avisa o impacto de excluir', async () => {
    await abrir('estrutura', 'Estrutura da fazenda');
    expect(within(screen.getByRole('list', { name: 'Retiros' })).getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getByRole('heading', { name: 'Sede · pastos' })).toBeTruthy();
    expect(screen.getByText('≈ 62,0')).toBeTruthy();
    expect(screen.getByText('opcional')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Retiro Novo · 14 pastos · capataz Dito/ }));
    expect(screen.getByText('Nenhum pasto neste retiro.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Sede · 18 pastos/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Excluir Sede' }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByText(/18 pastos, 3 currais, 26 cochos e 1 pluviômetros/)).toBeTruthy();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Excluir retiro' }));
    expect(screen.queryByText(/Simulado/)).toBeNull();
  });

  it('editar o pasto grava e recarrega com o nome novo', async () => {
    let estrutura = ESTRUTURA_DE_EXEMPLO;
    const paginaDoCliente = {
      ...paginaDoClienteDeExemplo,
      cadastro: {
        ...paginaDoClienteDeExemplo.cadastro,
        estrutura: () => Promise.resolve(sucesso({ origem: 'real' as const, conteudo: estrutura })),
      },
    };
    const canalDaGestao = {
      enviarPasto: ({ id, comando }: Parameters<NonNullable<CanalDaGestao['enviarPasto']>>[0]) => {
        estrutura = {
          ...estrutura,
          pastos: estrutura.pastos.map((pasto) => (pasto.id === id ? { ...pasto, nome: comando.nome } : pasto)),
        };
        return Promise.resolve(sucesso(null));
      },
    };
    abrirComoPapel('consultor', `${BASE}/estrutura`, { paginaDoCliente, canalDaGestao });
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Pasto 12' }));
    const gaveta = screen.getByRole('dialog');
    fireEvent.change(within(gaveta).getByLabelText('Nome do pasto'), { target: { value: 'Pasto 12 Novo' } });
    fireEvent.click(within(gaveta).getByRole('button', { name: 'Salvar pasto' }));
    expect(await screen.findByText('Pasto 12 Novo')).toBeTruthy();
  });

  it('D-204 · mostra a área calculada e qual das duas vale', async () => {
    const estrutura = {
      ...ESTRUTURA_DE_EXEMPLO,
      pastos: ESTRUTURA_DE_EXEMPLO.pastos.map((pasto, indice) =>
        indice === 0 ? { ...pasto, areaHa: 120, areaCalculada: 118.5, valeACalculada: true } : pasto,
      ),
    };
    const paginaDoCliente = {
      ...paginaDoClienteDeExemplo,
      cadastro: {
        ...paginaDoClienteDeExemplo.cadastro,
        estrutura: () => Promise.resolve(sucesso({ origem: 'real' as const, conteudo: estrutura })),
      },
    };
    abrirComoPapel('consultor', `${BASE}/estrutura`, { paginaDoCliente });
    expect(await screen.findByText('calculada 118,5 · vale a calculada')).toBeTruthy();
  });

  it('exige o nome do retiro', async () => {
    await abrir('estrutura', 'Estrutura da fazenda');
    fireEvent.click(screen.getByRole('button', { name: '+ Retiro' }));
    const dialogo = screen.getByRole('dialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Salvar retiro' }));
    expect(within(dialogo).getByText('Dê um nome ao retiro.')).toBeTruthy();
  });
});

describe('T-282 · contrato', () => {
  it('mostra vigência e escopo, sem nenhum valor em reais', async () => {
    await abrir('contrato', 'Contrato');
    expect(screen.getByText('01/03/2026 a 28/02/2027')).toBeTruthy();
    expect(screen.getByText('1 por mês · 9 de 12 feitas')).toBeTruthy();
    expect(screen.getByText('Ativo · renova em 90 dias')).toBeTruthy();
    expect(within(screen.getByRole('list', { name: 'Escopo' })).getAllByRole('listitem')).toHaveLength(5);
    expect(document.body.textContent).not.toContain('R$');
  });
});

describe('T-283 · importar pastos', () => {
  it('lê o GeoJSON e mostra a prévia com a área calculada', async () => {
    await abrir('importar-pastos', 'Importar pastos');
    const geo = JSON.stringify({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { name: 'Pasto Sem Cadastro' },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [-51.9, -14.2],
                [-51.8, -14.2],
                [-51.8, -14.1],
                [-51.9, -14.2],
              ],
            ],
          },
        },
      ],
    });
    const arquivo = new File([geo], 'pastos.geojson', { type: 'application/geo+json' });
    fireEvent.change(screen.getByLabelText('Arquivo KML, KMZ ou GeoJSON'), { target: { files: [arquivo] } });
    expect(await screen.findByText('1 polígonos detectados')).toBeTruthy();
    expect(screen.getByLabelText('Nome do pasto Pasto Sem Cadastro')).toBeTruthy();
    expect(screen.getByText(/≈ .* ha/)).toBeTruthy();
    expect(screen.queryByLabelText(/Capacidade \(UA\)/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Salvar tudo (1)' })).toBeTruthy();
  });
});

describe('T-284 · configurações da fazenda', () => {
  it('valida o peso do saco e simula o salvamento', async () => {
    await abrir('configuracoes', 'Configurações da fazenda');
    const peso = screen.getByLabelText('Peso padrão do saco');
    fireEvent.change(peso, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar configurações' }));
    expect(screen.getByText('Informe o peso do saco em kg (maior que zero).')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Capacidade do veículo'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar configurações' }));
    expect(screen.getByText('Informe a capacidade do veículo em kg (maior que zero).')).toBeTruthy();

    fireEvent.change(peso, { target: { value: '25' } });
    fireEvent.change(screen.getByLabelText('Capacidade do veículo'), { target: { value: '1000' } });
    expect(screen.getByText('≈ 40 sacos de 25 kg')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar configurações' }));
    expect(screen.getByText('Indisponível')).toBeTruthy();
  });

  it('adiciona e exclui raças sem repetir', async () => {
    await abrir('configuracoes', 'Configurações da fazenda');
    fireEvent.change(screen.getByLabelText('Nova raça'), { target: { value: 'nelore' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar raça' }));
    expect(screen.getByText('Esta raça já está na lista.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Nova raça'), { target: { value: 'Brahman' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar raça' }));
    expect(within(screen.getByRole('list', { name: 'Raças' })).getAllByRole('listitem')).toHaveLength(4);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir raça Senepol' }));
    expect(within(screen.getByRole('list', { name: 'Raças' })).getAllByRole('listitem')).toHaveLength(3);
  });
});
