import { describe, expect, it, vi } from 'vitest';
import { apertarEscQuandoODialogoAparece } from '../../../app/escNoCommitDeTeste.ts';
import { Dialogo } from './Dialogo.tsx';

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
