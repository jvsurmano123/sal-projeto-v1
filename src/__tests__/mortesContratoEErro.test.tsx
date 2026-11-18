/**
 * #35 — lacunas que sobravam depois do PR #60:
 *  - o pacote de campo traz `idempotency_key` em `mortes` (é o vínculo que some a duplicata);
 *  - a aba de mortes mostra a mensagem de erro (antes o `if (error)` ficava dentro do `if (loading)`).
 */
import React from 'react';
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DeathHistoryTab } from '@/features/mortality/components/DeathHistoryTab';
import type { Profile } from '@/types';

const perfil: Profile = { id: 'u', farm_id: 'f', role: 'admin', full_name: 'U', created_at: '2026-11-10T12:00:00Z' };
const noop = async () => true;

describe('pacote de campo: mortes com idempotency_key', () => {
  it('0041 (última definição de pacote_de_campo) serializa a linha inteira de `mortes` (to_jsonb(t.*)), que inclui idempotency_key', () => {
    const sql = readFileSync('supabase/migrations/0041_pacote_de_campo_estoque.sql', 'utf8');
    const ini = sql.indexOf("'mortes', (");
    const fim = sql.indexOf("'nascimentos', (");
    expect(ini).toBeGreaterThan(0);
    expect(fim).toBeGreaterThan(ini);
    const bloco = sql.slice(ini, fim);
    expect(bloco).toMatch(/to_jsonb\(t\.\*\)/);
    expect(bloco).not.toMatch(/jsonb_build_object/); // lista explícita de colunas poderia esquecer a chave
    const coluna = readFileSync('supabase/migrations/0027_add_idempotency_mortes.sql', 'utf8');
    expect(coluna).toMatch(/ADD COLUMN IF NOT EXISTS idempotency_key text UNIQUE/);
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
