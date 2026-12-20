import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { IDS_DO_CAMPO as I, renderizarNoCampo } from '../../testes/renderizarNoCampo.tsx';

const RETROATIVO = `/campo/${I.fazenda}/distribuicao/retroativo`;

describe('T-513 · lançamento retroativo (só admin)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(`central:campo:retiro:${I.fazenda}`, I.retiroNorte);
  });

  it('capataz não pode: vê o aviso e não o interruptor', async () => {
    await renderizarNoCampo({ caminho: RETROATIVO, perfil: 'capataz', retiros: [I.retiroNorte] });
    expect(await screen.findByText('Só para administradores', { selector: 'h2' })).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('admin liga o modo correção, vê a faixa âmbar e grava com o dia passado', async () => {
    const { cofre, roteador } = await renderizarNoCampo({
      caminho: RETROATIVO,
      perfil: 'admin',
      retiros: [I.retiroNorte],
    });
    fireEvent.click(await screen.findByRole('switch', { name: 'Modo correção' }));
    expect(await screen.findByText('Modo correção ligado')).toBeTruthy();
    expect(screen.getByText(/Cochos de 02\/12/)).toBeTruthy();
    fireEvent.click(await screen.findByRole('link', { name: /Cocho do Buriti/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Mais um saco' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Salvar · / }));
    await waitFor(async () => {
      expect(await cofre.lerFila(I.fazenda)).toHaveLength(1);
    });
    const [item] = await cofre.lerFila(I.fazenda);
    expect(item?.lancamento.diaFato).toBe('2026-12-02');
    expect(item?.lancamento).toMatchObject({ payload: { modo: 'retroativo' } });
    expect(roteador.state.location.pathname).toContain('/distribuicao/');
  });

  it('Voltar para hoje desliga o modo correção', async () => {
    await renderizarNoCampo({ caminho: RETROATIVO, perfil: 'admin', retiros: [I.retiroNorte] });
    fireEvent.click(await screen.findByRole('switch', { name: 'Modo correção' }));
    await screen.findByText('Modo correção ligado');
    fireEvent.click(screen.getByRole('button', { name: 'Voltar para hoje' }));
    await waitFor(() => {
      expect(screen.queryByText('Modo correção ligado')).toBeNull();
    });
  });
});
