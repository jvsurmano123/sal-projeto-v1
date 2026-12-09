import { configure, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, criarPadroesEmMemoria } from '../../../app/cenarioDeTeste';

configure({ asyncUtilTimeout: 5_000 });

describe('D-047 · T-600 padrões com as versões e o que mudou', () => {
  it('lista forrageiras e parâmetros de manejo com a versão em uso, a data e o rascunho', async () => {
    abrirComoPapel('diretoria_tecnica', '/padroes');

    const forrageiras = await screen.findByRole('row', { name: /Forrageiras/ });
    expect(forrageiras.textContent).toContain('v4');
    expect(forrageiras.textContent).toContain('15/07/2026');
    const manejo = screen.getByRole('row', { name: /Parâmetros de manejo/ });
    expect(manejo.textContent).toContain('v2');
    expect(manejo.textContent).toContain('20/11/2026');
    expect(manejo.textContent).toContain('Rascunho v3 · 3 alterações');
    expect(within(manejo).getByRole('link', { name: 'Parâmetros de manejo' }).getAttribute('href')).toBe(
      '/padroes/parametros-de-manejo',
    );

    const categorias = screen.getByRole('row', { name: /Categorias animais/ });
    expect(categorias.textContent).toContain('v8');
    expect(within(categorias).getByRole('link', { name: 'Categorias animais' }).getAttribute('href')).toBe(
      '/padroes/categorias',
    );

    const racas = screen.getByRole('row', { name: /Raças/ });
    expect(racas.textContent).toContain('v6');

    const causas = screen.getByRole('row', { name: /Causas de morte/ });
    expect(causas.textContent).toContain('v4');
    expect(within(causas).getByRole('link', { name: 'Causas de morte' }).getAttribute('href')).toBe(
      '/padroes/causas-e-racas',
    );
  });

  it('o painel de versões diz o que mudou em cada versão', async () => {
    abrirComoPapel('diretoria_tecnica', '/padroes');

    const versoes = await screen.findByRole('region', { name: 'Versões' });
    expect(versoes.textContent).toContain('v3 · rascunho');
    expect(versoes.textContent).toContain('3 alterações · OF na seca, garrotes, curva do repasse');
    expect(versoes.textContent).toContain('v2 · em uso');
    expect(versoes.textContent).toContain('20/11/2026 · 2 alterações · consumo, mês de início das águas');
    expect(versoes.textContent).toContain('01/11/2026 · primeira versão');
  });

  it('explica a regra das versões antes da tabela', async () => {
    abrirComoPapel('diretoria_tecnica', '/padroes');

    expect(await screen.findByText('Planos publicados mantêm a versão')).toBeTruthy();
  });

  it('o gestor não abre os padrões', async () => {
    abrirComoPapel('gestor', '/padroes');

    expect(await screen.findByRole('heading', { name: 'Os Padrões Máxima são da diretoria técnica' })).toBeTruthy();
  });

  it('sem sinal ao abrir a visão geral', async () => {
    const padroes = criarPadroesEmMemoria();
    padroes.padroes.falharAoLer({ codigo: 'sem_conexao' });
    abrirComoPapel('diretoria_tecnica', '/padroes', { padroes });

    expect(await screen.findByText('Sem sinal')).toBeTruthy();
  });
});
