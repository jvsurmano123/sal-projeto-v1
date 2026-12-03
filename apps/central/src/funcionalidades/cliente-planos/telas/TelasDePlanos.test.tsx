import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { abrirComoPapel } from '../../../app/cenarioDeTeste';

const BASE = '/fazendas/fazenda-exemplo';

async function abrir(caminho: string, titulo: string) {
  abrirComoPapel('consultor', `${BASE}/${caminho}`);
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeTruthy();
  expect(await screen.findByText('Dados de exemplo')).toBeTruthy();
}

describe('T-240 · Plano Tático', () => {
  it('mostra o cronograma com totais e alerta de capacidade, e marca uma entrada como realizada', async () => {
    await abrir('plano-tatico', 'Plano Tático');
    expect(screen.getByText(/pico 1\.200 × capacidade 1\.000 cab em jan\/27/)).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Documento Plano Tático 2026/27' })).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Entradas/ }));
    const [primeira] = screen.getAllByRole('button', { name: 'Marcar realizada' });
    if (primeira === undefined) throw new Error('sem entrada planejada');
    fireEvent.click(primeira);
    const dialogo = screen.getByRole('dialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Marcar realizada' }));
    expect(within(dialogo).getByText('Informe quantas cabeças entraram (mínimo 1).')).toBeTruthy();
  });
});

describe('T-241 · calendário sanitário', () => {
  it('trava obrigatórias, bloqueia a publicação com célula inválida', async () => {
    await abrir('calendario-sanitario', 'Calendário sanitário');
    const travada = screen.getByRole('button', { name: /Bezerras 3–8 m, mar: B19 · obrig\./ });
    expect(travada.hasAttribute('disabled')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Publicar v2' }));
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByRole('alert').textContent).toContain('Corrija 1 célula antes de publicar');
    expect(within(dialogo).getByRole('button', { name: 'Publicar v2' }).hasAttribute('disabled')).toBe(true);
  });
});

describe('T-242 · metas', () => {
  it('mostra o semáforo, a série mensal e simula a publicação', async () => {
    await abrir('metas', 'Metas');
    expect(screen.getByText('Estimado · 3 de 11 lotes sem pesagem')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Série mensal' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Publicar acordadas' }));
    expect(
      screen.getAllByRole('status').some((aviso) => aviso.textContent.includes('Simulado: nada foi gravado')),
    ).toBe(true);
  });
});
