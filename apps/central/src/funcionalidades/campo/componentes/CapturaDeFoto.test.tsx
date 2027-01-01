import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CapturaDeFoto } from './CapturaDeFoto.tsx';

describe('R2 · foto pronta', () => {
  it.each(['Trocar foto', 'Remover'])('o botão "%s" tem 48 px de altura', (name) => {
    render(<CapturaDeFoto foto="AAAA" aoTrocar={() => undefined} />);
    expect(screen.getByRole('button', { name }).className).toMatch(/(^|\s)min-h-12(\s|$)/);
  });
});
