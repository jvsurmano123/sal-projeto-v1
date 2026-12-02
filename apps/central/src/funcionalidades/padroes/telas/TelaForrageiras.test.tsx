import { configure, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel, criarPadroesEmMemoria } from '../../../app/cenarioDeTeste';

const CAMINHO = '/padroes/forrageiras';

configure({ asyncUtilTimeout: 5_000 });

describe('D-913 · D-911 · T-602 tabela por forrageira com o suporte calculado', () => {
  it('lista as 7 forrageiras da v4 com produção, diferimento, alturas e suporte águas · seca', async () => {
    abrirComoPapel('diretoria_tecnica', CAMINHO);

    const tabela = await screen.findByRole('table', { name: 'Forrageiras publicadas' });
    const linhas = within(tabela).getAllByRole('row').slice(1);
    expect(linhas).toHaveLength(7);
    const braquiarao = linhas[0]?.textContent ?? '';
    expect(braquiarao).toContain('Braquiarão (Marandu)');
    expect(braquiarao).toContain('11.000');
    expect(braquiarao).toContain('6.500');
    expect(braquiarao).toContain('600 · 605');
    expect(linhas[6]?.textContent).toContain('—');
    expect(screen.getByText('Publicado v4')).toBeTruthy();
    expect(screen.getByText(/\(11\.000 − 6\.500\) ÷ 150 ÷ 5,0% =/)).toBeTruthy();
  });

  it('D-913 · a edição fica para a próxima entrega: o rascunho v5 está desligado e diz por quê', async () => {
    abrirComoPapel('diretoria_tecnica', CAMINHO);

    const criar = await screen.findByRole('button', { name: 'Criar rascunho v5' });
    expect(criar).toHaveProperty('disabled', true);
    expect(criar.getAttribute('aria-describedby')).toBeTruthy();
  });

  it('o consultor não abre os padrões', async () => {
    abrirComoPapel('consultor', CAMINHO);

    expect(await screen.findByRole('heading', { name: 'Os Padrões Máxima são da diretoria técnica' })).toBeTruthy();
  });

  it('sem sinal ao abrir as forrageiras', async () => {
    const padroes = criarPadroesEmMemoria();
    padroes.forrageiras.falharAoLer({ codigo: 'sem_conexao' });
    abrirComoPapel('diretoria_tecnica', CAMINHO, { padroes });

    expect(await screen.findByText('Sem sinal')).toBeTruthy();
  });
});
