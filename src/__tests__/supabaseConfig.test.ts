import { describe, it, expect } from 'vitest';
import { validarConfigSupabase, hostDoSupabase } from '@/lib/supabaseConfig';
// O mesmo critério roda no build (scripts/verificar-env.mjs): os dois precisam concordar.
import { validarConfigSupabase as validarNoBuild } from '../../scripts/verificar-env.mjs';

const jwt = (role: string) =>
  `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.assinatura`;

const casos: Array<[string, string | undefined, string | undefined, boolean, RegExp?]> = [
  ['projeto Supabase na nuvem + chave anon', 'https://abcdefghij.supabase.co', jwt('anon'), true],
  ['chave de teste simples (CI e testes)', 'https://example.supabase.co', 'dummy', true],
  ['Supabase local (supabase start)', 'http://127.0.0.1:54321', jwt('anon'), true],
  ['localhost', 'http://localhost:54321', 'dummy', true],
  ['URL ausente', undefined, 'dummy', false, /VITE_SUPABASE_URL/],
  ['URL vazia', '   ', 'dummy', false, /VITE_SUPABASE_URL/],
  ['chave ausente', 'https://abcdefghij.supabase.co', undefined, false, /VITE_SUPABASE_ANON_KEY/],
  ['URL sem https', 'http://abcdefghij.supabase.co', 'dummy', false, /https/],
  ['domínio que não é do Supabase', 'https://exemplo.com', 'dummy', false, /supabase\.co/],
  ['domínio que só termina parecido', 'https://supabase.co.evil.com', 'dummy', false, /supabase\.co/],
  ['subdomínio enganoso', 'https://abc.supabase.co.evil.com', 'dummy', false, /supabase\.co/],
  ['texto que não é URL', 'meu-projeto', 'dummy', false, /URL/],
  ['placeholder do .env.example', 'https://SEU-PROJETO.supabase.co', 'sua-anon-key', false, /\.env\.example|placeholder|exemplo/i],
  ['chave de serviço (service_role) no front-end', 'https://abcdefghij.supabase.co', jwt('service_role'), false, /service_role|serviço/i],
  ['chave secreta nova (sb_secret_)', 'https://abcdefghij.supabase.co', 'sb_secret_abc', false, /serviço|secret/i],
];

describe('validarConfigSupabase', () => {
  it.each(casos)('%s', (_nome, url, chave, ok, msg) => {
    for (const validar of [validarConfigSupabase, validarNoBuild]) {
      const r = validar(url, chave);
      expect(r.ok).toBe(ok);
      if (!ok && msg) expect(r.erro).toMatch(msg);
    }
  });

  it('o erro nunca repete a chave', () => {
    const chave = jwt('service_role');
    const r = validarConfigSupabase('https://abcdefghij.supabase.co', chave);
    expect(JSON.stringify(r)).not.toContain(chave);
  });
});

describe('hostDoSupabase', () => {
  it('mostra só o host (sem chave, sem caminho)', () => {
    expect(hostDoSupabase('https://abcdefghij.supabase.co/rest/v1?x=1')).toBe('abcdefghij.supabase.co');
    expect(hostDoSupabase('http://127.0.0.1:54321')).toBe('127.0.0.1:54321');
    expect(hostDoSupabase(undefined)).toBeNull();
    expect(hostDoSupabase('lixo')).toBeNull();
  });
});
