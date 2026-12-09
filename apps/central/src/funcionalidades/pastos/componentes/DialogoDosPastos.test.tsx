import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { apertarEscQuandoODialogoAparece } from '../../../app/escNoCommitDeTeste.ts';
import { DialogoDosPastos } from './DialogoDosPastos.tsx';

function Cenario({ aoCancelar }: { readonly aoCancelar: () => void }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setAberto(true);
        }}
      >
        Abrir a exclusão
      </button>
      {aberto ? (
        <DialogoDosPastos
          id="exclusao"
          titulo="Excluir o pasto?"
          aoCancelar={() => {
            setAberto(false);
            aoCancelar();
          }}
          acoes={<button type="button">Confirmar</button>}
        >
          <p>Some para sempre.</p>
        </DialogoDosPastos>
      ) : null}
    </>
  );
}

describe('DialogoDosPastos · Esc', () => {
  it('fecha no commit em que o diálogo aparece, antes de qualquer efeito passivo', async () => {
    const cancelar = vi.fn();
    await apertarEscQuandoODialogoAparece(() => (
      <DialogoDosPastos
        id="exclusao"
        titulo="Excluir o pasto?"
        aoCancelar={cancelar}
        acoes={<button type="button">Confirmar</button>}
      >
        <p>Some para sempre.</p>
      </DialogoDosPastos>
    ));
    expect(cancelar).toHaveBeenCalledTimes(1);
  });
});

describe('DialogoDosPastos · foco', () => {
  it('abre no primeiro focável (a ação) e devolve o foco ao gatilho ao fechar', () => {
    const cancelar = vi.fn();
    render(<Cenario aoCancelar={cancelar} />);
    const gatilho = screen.getByRole('button', { name: 'Abrir a exclusão' });
    gatilho.focus();

    fireEvent.click(gatilho);

    const dialogo = screen.getByRole('dialog');
    expect(document.activeElement).toBe(within(dialogo).getByRole('button', { name: 'Confirmar' }));

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(cancelar).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(gatilho);
  });
});
