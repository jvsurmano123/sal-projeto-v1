import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProfileInfo } from '@/features/settings/components/ProfileInfo';
import type { Profile } from '@/types';

const profile = { id: 'u1', full_name: 'Maria Silva', email: 'maria@x.com', role: 'admin' } as Profile;

describe('Ajustes mostra a que projeto Supabase o app está conectado (#10)', () => {
  it('mostra só o host, nunca a chave', () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://abcdefghij.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'chave-secreta-de-teste');
    const { container } = render(<ProfileInfo profile={profile} onUpdateProfile={vi.fn()} isSubmitting={false} />);
    expect(screen.getByTestId('host-supabase')).toHaveTextContent('abcdefghij.supabase.co');
    expect(container.textContent).not.toContain('chave-secreta-de-teste');
    vi.unstubAllEnvs();
  });

  it('URL inválida: não mostra o bloco', () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'lixo');
    render(<ProfileInfo profile={profile} onUpdateProfile={vi.fn()} isSubmitting={false} />);
    expect(screen.queryByTestId('host-supabase')).toBeNull();
    vi.unstubAllEnvs();
  });
});
