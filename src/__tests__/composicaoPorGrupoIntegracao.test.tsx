/**
 * #38 — integração: o serviço calcula o primeiro nascimento POR GRUPO a partir
 * do banco local e o modal do lote usa isso para não descontar nascimento de
 * quem nasceu depois da morte (o bug original estava aqui, no modal).
 */
import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { usarBancoLocalDeTeste, criarPacoteFalso, FAZENDA_A, ADMIN_A } from './helpers/bancoLocalDeTeste';
import { gravarPacote } from '@/lib/bancoLocal';
import { birthService } from '@/features/herd/services/birthService';
import { LotDetailsModal } from '@/features/herd/components/LotDetailsModal';
import type { DeathRecord } from '@/types';

const ESCOPO = `${FAZENDA_A}:${ADMIN_A}`;
const LOTE = `${FAZENDA_A}:lote-1`;
const NEL = `${FAZENDA_A}:raca-1`;
const ANG = `${FAZENDA_A}:raca-2`;

const nasc = (id: string, data: string, breed: string, sex: string, qtd: number) => ({
  id: `${FAZENDA_A}:${id}`, farm_id: FAZENDA_A, pasture_id: `${FAZENDA_A}:pasto-1`, lot_id: LOTE, birth_date: data, quantity: qtd,
  details: [{ id: `${id}-d`, birth_id: `${FAZENDA_A}:${id}`, breed_id: breed, sex, quantity: qtd }],
});

const morte = (o: Partial<DeathRecord>): DeathRecord =>
  ({
    id: 'm', farm_id: FAZENDA_A, lot_id: LOTE, quantity: 1, death_date: '2026-06-01', cause: 'doenca',
    registered_by: 'u', registered_by_name: 'U', created_at: '2026-06-01T00:00:00Z', ...o,
  }) as DeathRecord;

beforeEach(async () => {
  usarBancoLocalDeTeste();
  const p = criarPacoteFalso({
    farmId: FAZENDA_A, userId: ADMIN_A,
    conjuntos: {
      nascimentos: [
        nasc('n1', '2026-03-01', NEL, 'macho', 4),
        nasc('n2', '2026-09-01', ANG, 'femea', 6), // grupo que só nasce em setembro
      ],
    },
  });
  await gravarPacote(p, { farmId: FAZENDA_A, userId: ADMIN_A });
});

describe('getLotBirthData', () => {
  it('devolve o primeiro nascimento do lote e o de cada grupo raça+sexo', async () => {
    const dados = await birthService.getLotBirthData(ESCOPO, LOTE);
    expect(dados.primeiroNascimento).toBe('2026-03-01');
    expect(dados.primeiroNascimentoPorGrupo).toEqual({ [`${NEL}:macho`]: '2026-03-01', [`${ANG}:femea`]: '2026-09-01' });
    expect(dados.breakdown).toHaveLength(2);
  });
});

describe('LotDetailsModal com dados reais do banco local', () => {
  it('morte de Angus fêmea em junho (antes de o grupo nascer em setembro) não abate o grupo e é sinalizada', async () => {
    render(
      <LotDetailsModal
        isOpen onClose={() => {}} escopo={ESCOPO}
        lot={{ id: LOTE, name: 'Recria', animal_count: 10 }}
        deaths={[morte({ quantity: 2, breed_id: ANG, sex: 'femea', death_date: '2026-06-01' })]}
      />,
    );
    expect(await screen.findByText(/últimos 365 dias: 10 cabeças\. Cabeças do lote: 10/)).toBeInTheDocument();
    expect(screen.getByText(/2 mortes anteriores ao primeiro nascimento do lote ou do grupo/)).toBeInTheDocument();
  });

  it('morte depois do nascimento do grupo abate a linha; excedente sobre o lote aparece e o total nunca é negativo', async () => {
    render(
      <LotDetailsModal
        isOpen onClose={() => {}} escopo={ESCOPO}
        lot={{ id: LOTE, name: 'Recria', animal_count: 3 }}
        deaths={[morte({ quantity: 2, breed_id: ANG, sex: 'femea', death_date: '2026-10-01' })]}
      />,
    );
    expect(await screen.findByText(/últimos 365 dias: 8 cabeças\. Cabeças do lote: 3/)).toBeInTheDocument();
    expect(screen.getByText(/A estimativa tem 5 cabeças a mais que o lote/)).toBeInTheDocument();
  });

  it('mortes demais: o total estimado fica em 0, nunca negativo', async () => {
    render(
      <LotDetailsModal
        isOpen onClose={() => {}} escopo={ESCOPO}
        lot={{ id: LOTE, name: 'Recria', animal_count: 0 }}
        deaths={[morte({ quantity: 50, death_date: '2026-10-01' })]}
      />,
    );
    expect(await screen.findByText(/últimos 365 dias: 0 cabeças/)).toBeInTheDocument();
    expect(screen.queryByText(/-\d/)).toBeNull();
  });
});
