/**
 * LotDetailsModal (issue #38): a composição estimada considera mortes sem
 * raça/sexo, ignora mortes com envio 'problema' e mostra a relação com "Cabeças".
 */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { DeathRecord } from '@/types';

vi.mock('@/features/herd/hooks/useLotBirthBreakdown', () => ({
  useLotBirthBreakdown: () => ({
    breakdown: [
      { breed_id: 'ang', breed_name: 'Angus', sex: 'femea', quantity: 10 },
      { breed_id: 'nel', breed_name: 'Nelore', sex: 'macho', quantity: 8 },
    ],
    primeiroNascimento: '2026-03-01',
    primeiroNascimentoPorGrupo: { 'ang:femea': '2026-03-01', 'nel:macho': '2026-03-01' },
    loading: false,
    error: null,
  }),
}));

import { LotDetailsModal } from '@/features/herd/components/LotDetailsModal';

const morte = (o: Partial<DeathRecord> & { envio?: 'aguardando' | 'problema' }): DeathRecord =>
  ({
    id: 'm', farm_id: 'f', lot_id: 'L1', quantity: 1, death_date: '2026-06-01', cause: 'doenca',
    registered_by: 'u', registered_by_name: 'U', created_at: '2026-06-01T00:00:00Z', ...o,
  }) as DeathRecord;

function abrir(deaths: DeathRecord[], animalCount = 18) {
  render(
    <LotDetailsModal isOpen onClose={() => {}} lot={{ id: 'L1', name: 'Recria', animal_count: animalCount }} deaths={deaths} />,
  );
}

describe('LotDetailsModal: composição estimada', () => {
  it('morte sem raça/sexo aparece como linha própria e a estimativa fecha com as cabeças', () => {
    abrir([morte({ quantity: 3 })], 15);
    expect(screen.getByText(/Mortes sem raça\/sexo informado/)).toBeInTheDocument();
    expect(screen.getByText('−3')).toBeInTheDocument();
    expect(screen.getByText(/últimos 365 dias: 15 cabeças\. Cabeças do lote: 15/)).toBeInTheDocument();
    expect(screen.queryByText(/não classificada/)).toBeNull();
  });

  it("morte com envio 'problema' não entra na composição", () => {
    abrir([morte({ quantity: 5, breed_id: 'ang', sex: 'femea', envio: 'problema' })], 18);
    expect(screen.getByText(/últimos 365 dias: 18 cabeças\. Cabeças do lote: 18/)).toBeInTheDocument();
    expect(screen.queryByText(/Mortes sem raça/)).toBeNull();
  });

  it('mostra as cabeças não classificadas quando o lote tem mais que a estimativa', () => {
    abrir([], 25);
    expect(screen.getByText(/7 cabeças não classificadas/)).toBeInTheDocument();
  });
});
