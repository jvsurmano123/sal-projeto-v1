import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { apertarEscQuandoODialogoAparece } from '../../../app/escNoCommitDeTeste.ts';
import { Dialogo } from './Dialogo.tsx';

function Cenario({ aoFechar }: { readonly aoFechar: () => void }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setAberto(true);
        }}
      >
        Abrir o diálogo
      </button>
      {aberto ? (
        <Dialogo
          forma="modal"
          titulo="Excluir a conta"
          aoFechar={() => {
            setAberto(false);
            aoFechar();
          }}
        >
          <p>Some para sempre.</p>
        </Dialogo>
      ) : null}
    </>
  );
}

describe('Dialogo · Esc', () => {
  it('fecha no commit em que o diálogo aparece, antes de qualquer efeito passivo', async () => {
    const fechar = vi.fn();
    await apertarEscQuandoODialogoAparece(() => (
      <Dialogo forma="modal" titulo="Excluir a conta" aoFechar={fechar}>
        <p>Some para sempre.</p>
      </Dialogo>
    ));
    expect(fechar).toHaveBeenCalledTimes(1);
  });
});

describe('Dialogo · foco', () => {
  it('abre no primeiro focável e devolve o foco ao gatilho ao fechar', () => {
    const fechar = vi.fn();
    render(<Cenario aoFechar={fechar} />);
    const gatilho = screen.getByRole('button', { name: 'Abrir o diálogo' });
    gatilho.focus();

    fireEvent.click(gatilho);

    const dialogo = screen.getByRole('dialog');
    expect(document.activeElement).toBe(within(dialogo).getByRole('button', { name: 'Fechar' }));

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(fechar).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(gatilho);
  });
});
