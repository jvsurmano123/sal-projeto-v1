import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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

  it('aparelho sem dados leva a preparar para o campo', async () => {
    await renderizarNoCampo({ caminho: `/campo/${I.fazenda}`, pacote: null });
    expect(await screen.findByText('O aparelho ainda não tem os dados da fazenda')).toBeTruthy();
  });
});
