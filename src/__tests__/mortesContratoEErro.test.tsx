/**
 * #35 — contrato do pacote e estados da aba de mortes:
 *  - o pacote de campo traz `idempotency_key` em `mortes` (é o vínculo que some a duplicata);
 *  - a aba mostra o carregamento e o aviso de erro (sem esconder a lista).
 */
import React from 'react';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DeathHistoryTab } from '@/features/mortality/components/DeathHistoryTab';
import type { Profile } from '@/types';

const perfil: Profile = { id: 'u', farm_id: 'f', role: 'admin', full_name: 'U', created_at: '2026-11-10T12:00:00Z' };
const noop = async () => true;

/** Última migração (por número) que (re)define `pacote_de_campo`: é a definição vigente. */
function definicaoVigenteDoPacote(): { arquivo: string; sql: string } {
  const dir = 'supabase/migrations';
  const candidatas = readdirSync(dir)
    .filter((f) => /^\d+.*\.sql$/.test(f))
    .sort()
    .map((f) => ({ arquivo: f, sql: readFileSync(`${dir}/${f}`, 'utf8') }))
    .filter(({ sql }) => /CREATE\s+(OR\s+REPLACE\s+)?FUNCTION\s+(public\.)?pacote_de_campo\s*\(/i.test(sql));
  expect(candidatas.length).toBeGreaterThan(0);
  return candidatas[candidatas.length - 1];
}

describe('pacote de campo: mortes com idempotency_key', () => {
  it('a definição vigente de pacote_de_campo serializa a linha inteira de `mortes` (to_jsonb(t.*)), que inclui idempotency_key', () => {
    const { arquivo, sql } = definicaoVigenteDoPacote();
    const ini = sql.search(/'mortes'\s*,\s*\(/);
    expect(ini, `${arquivo}: bloco 'mortes' não encontrado`).toBeGreaterThan(0);
    const resto = sql.slice(ini + 1);
    const fimRel = resto.search(/\n\s*'\w+'\s*,\s*\(/); // próximo conjunto do jsonb_build_object
    const bloco = resto.slice(0, fimRel > 0 ? fimRel : undefined);
    expect(bloco, arquivo).toMatch(/to_jsonb\(\s*t\.\*\s*\)/);
    expect(bloco, arquivo).not.toMatch(/to_jsonb\(\s*t\.\*\s*\)\s*-/); // `- 'idempotency_key'` removeria a chave
    expect(bloco, arquivo).not.toMatch(/jsonb_build_object/); // lista explícita de colunas poderia esquecer a chave
  });

  it('a coluna mortes.idempotency_key existe em alguma migração', () => {
    const dir = 'supabase/migrations';
    const todas = readdirSync(dir).filter((f) => f.endsWith('.sql')).map((f) => readFileSync(`${dir}/${f}`, 'utf8')).join('\n');
    expect(todas).toMatch(/ALTER\s+TABLE\s+mortes\s+ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+idempotency_key/i);
  });
});

describe('DeathHistoryTab: estados', () => {
  it('mostra o erro mesmo sem estar carregando', () => {
    render(<DeathHistoryTab deaths={[]} loading={false} error="Falhou ao ler" profile={perfil} onRevert={noop} isSubmitting={false} />);
    expect(screen.getByText('Falhou ao ler')).toBeInTheDocument();
  });

  it('mostra o esqueleto ao carregar, sem erro', () => {
    render(<DeathHistoryTab deaths={[]} loading error={null} profile={perfil} onRevert={noop} isSubmitting={false} />);
    expect(screen.getByText('Histórico de Mortes')).toBeInTheDocument();
    expect(screen.queryByText('Nenhuma morte registrada.')).toBeNull();
    expect(document.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
  });
});
