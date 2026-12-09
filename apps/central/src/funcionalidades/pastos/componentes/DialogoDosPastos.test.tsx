import { describe, expect, it, vi } from 'vitest';
import { apertarEscQuandoODialogoAparece } from '../../../app/escNoCommitDeTeste.ts';
import { DialogoDosPastos } from './DialogoDosPastos.tsx';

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
