import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { apertarEscQuandoODialogoAparece } from '../../../app/escNoCommitDeTeste.ts';
import { prenderFoco, useFocoQueVolta } from './focoPreso.ts';

function GavetaDeTeste({ aoFechar }: { readonly aoFechar: () => void }) {
  const fechar = useRef<HTMLButtonElement>(null);
  useFocoQueVolta(fechar);
  return (
    <div
      role="dialog"
      onKeyDown={(evento) => {
        prenderFoco(evento, aoFechar);
      }}
    >
      <button ref={fechar} type="button" onClick={aoFechar}>
        Fechar o histórico
      </button>
    </div>
  );
}

describe('focoPreso do PAN · Esc', () => {
  it('fecha no commit em que a gaveta aparece: o foco já está dentro, antes de qualquer efeito passivo', async () => {
    const fechar = vi.fn();
    await apertarEscQuandoODialogoAparece(() => <GavetaDeTeste aoFechar={fechar} />);
    expect(fechar).toHaveBeenCalledTimes(1);
  });
});
