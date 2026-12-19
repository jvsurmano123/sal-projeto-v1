import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MolduraDeAcesso } from './MolduraDeAcesso.tsx';

describe('moldura de acesso · rodapé', () => {
  it('mostra a sede da Máxima em Goiânia (GO)', () => {
    render(<MolduraDeAcesso>conteúdo</MolduraDeAcesso>);

    expect(screen.getByRole('contentinfo').textContent).toBe('© 2026 Máxima Agronegócios · Goiânia (GO)');
    expect(screen.queryByText(/Rio Verde/)).toBeNull();
  });
});
