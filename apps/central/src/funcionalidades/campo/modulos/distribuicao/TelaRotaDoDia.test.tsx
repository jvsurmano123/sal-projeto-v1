import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../../testes/renderizarNoCampo.tsx';

describe('T-512 · rota do dia', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('mostra o resumo, a próxima parada e a instrução em sacos', async () => {
    await renderizarNoCampo({
      caminho: `/campo/${I.fazenda}/distribuicao/rota`,
      perfil: 'capataz',
      retiros: [I.retiroNorte],
    });
    expect(await screen.findByText('Na ordem da rota')).toBeTruthy();
    expect(screen.getByText('Próxima')).toBeTruthy();
    expect(screen.getByText('1 saco de Sal mineral 80')).toBeTruthy();
    expect(screen.getByText('1 faltam')).toBeTruthy();
  });
});
