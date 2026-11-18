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

vi.mock('@/lib/outbox', () => import('./outbox/outboxFalsa'));
import { itensDaOutbox, limparOutboxFalsa, enfileirar } from './outbox/outboxFalsa';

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
    expect(screen.getByText(/Mortes de animais que não constam nos nascimentos/)).toBeInTheDocument();
    expect(screen.getByText('−2')).toBeInTheDocument();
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

// ─── Visão otimista: nascimentos e reversões ainda na outbox compõem a estimativa (#38, proposta 5) ───

const pendenteNasc = (id: string, o: { breed: string; sex: 'macho' | 'femea'; qtd: number; lote?: string | null; data?: string }) =>
  enfileirar('nascimento', {
    farm_id: FAZENDA_A,
    input: { pasture_id: `${FAZENDA_A}:pasto-1`, birth_date: o.data ?? '2026-11-05', idempotency_key: id, details: [{ breed_id: o.breed, sex: o.sex, quantity: o.qtd }] },
    registered_by: ADMIN_A, registered_by_name: 'U',
    lote_previsto_id: o.lote === undefined ? LOTE : o.lote,
  }, { id, farmId: FAZENDA_A });

describe('composição pela visão otimista da outbox', () => {
  beforeEach(() => { limparOutboxFalsa(); });

  it('nascimento pendente do lote entra na composição (sem "cabeças não classificadas")', async () => {
    await pendenteNasc('nasc-pend-1', { breed: NEL, sex: 'femea', qtd: 3 });
    render(<LotDetailsModal isOpen onClose={() => {}} escopo={ESCOPO} lot={{ id: LOTE, name: 'Recria', animal_count: 13 }} deaths={[]} />);
    expect(await screen.findByText(/últimos 365 dias: 13 cabeças\. Cabeças do lote: 13/)).toBeInTheDocument();
    expect(screen.queryByText(/não classificada/)).toBeNull();
  });

  it('nascimento pendente que falhou ou de outro lote não entra', async () => {
    await pendenteNasc('nasc-falho', { breed: NEL, sex: 'femea', qtd: 3 });
    itensDaOutbox.find((i) => i.id === 'nasc-falho')!.estado = 'falhou';
    await pendenteNasc('nasc-outro', { breed: NEL, sex: 'femea', qtd: 5, lote: `${FAZENDA_A}:lote-2` });
    render(<LotDetailsModal isOpen onClose={() => {}} escopo={ESCOPO} lot={{ id: LOTE, name: 'Recria', animal_count: 10 }} deaths={[]} />);
    expect(await screen.findByText(/últimos 365 dias: 10 cabeças\. Cabeças do lote: 10/)).toBeInTheDocument();
  });

  it('nascimento com reversão pendente sai da composição (como sai do total do lote)', async () => {
    await enfileirar('nascimento_reverter', { birth_id: `${FAZENDA_A}:n2`, farm_id: FAZENDA_A, lot_id: LOTE, quantity: 6 }, { id: 'rev-n2', farmId: FAZENDA_A });
    render(<LotDetailsModal isOpen onClose={() => {}} escopo={ESCOPO} lot={{ id: LOTE, name: 'Recria', animal_count: 4 }} deaths={[]} />);
    expect(await screen.findByText(/últimos 365 dias: 4 cabeças\. Cabeças do lote: 4/)).toBeInTheDocument();
    expect(screen.queryByText(/a mais que o lote/)).toBeNull();
  });

  it('o nascimento pendente já sincronizado (mesmo id no pacote) não conta em dobro', async () => {
    const p = criarPacoteFalso({
      farmId: FAZENDA_A, userId: ADMIN_A,
      conjuntos: { nascimentos: [nasc('n1', '2026-03-01', NEL, 'macho', 4), nasc('nasc-pend-1', '2026-11-05', NEL, 'femea', 3)] },
    });
    await gravarPacote(p, { farmId: FAZENDA_A, userId: ADMIN_A });
    await pendenteNasc(`${FAZENDA_A}:nasc-pend-1`, { breed: NEL, sex: 'femea', qtd: 3 });
    render(<LotDetailsModal isOpen onClose={() => {}} escopo={ESCOPO} lot={{ id: LOTE, name: 'Recria', animal_count: 7 }} deaths={[]} />);
    expect(await screen.findByText(/últimos 365 dias: 7 cabeças\. Cabeças do lote: 7/)).toBeInTheDocument();
  });

  it('id do nascimento no servidor é outro: o vínculo com o item pendente é a idempotency_key (sem contar em dobro)', async () => {
    const p = criarPacoteFalso({
      farmId: FAZENDA_A, userId: ADMIN_A,
      conjuntos: {
        nascimentos: [
          nasc('n1', '2026-03-01', NEL, 'macho', 4),
          { ...nasc('id-gerado-no-servidor', '2026-11-05', NEL, 'femea', 3), idempotency_key: 'chave-pend-9' },
        ],
      },
    });
    await gravarPacote(p, { farmId: FAZENDA_A, userId: ADMIN_A });
    await pendenteNasc('chave-pend-9', { breed: NEL, sex: 'femea', qtd: 3 });
    render(<LotDetailsModal isOpen onClose={() => {}} escopo={ESCOPO} lot={{ id: LOTE, name: 'Recria', animal_count: 7 }} deaths={[]} />);
    expect(await screen.findByText(/últimos 365 dias: 7 cabeças\. Cabeças do lote: 7/)).toBeInTheDocument();
  });

  it('servidor alocou o nascimento em OUTRO lote: o pendente não vira nascimento fantasma neste lote', async () => {
    const p = criarPacoteFalso({
      farmId: FAZENDA_A, userId: ADMIN_A,
      conjuntos: {
        nascimentos: [
          nasc('n1', '2026-03-01', NEL, 'macho', 4),
          { ...nasc('srv-1', '2026-11-05', NEL, 'femea', 3), lot_id: `${FAZENDA_A}:lote-2`, idempotency_key: 'chave-pend-7' },
        ],
      },
    });
    await gravarPacote(p, { farmId: FAZENDA_A, userId: ADMIN_A });
    await pendenteNasc('chave-pend-7', { breed: NEL, sex: 'femea', qtd: 3 }); // previa o lote-1
    render(<LotDetailsModal isOpen onClose={() => {}} escopo={ESCOPO} lot={{ id: LOTE, name: 'Recria', animal_count: 4 }} deaths={[]} />);
    expect(await screen.findByText(/últimos 365 dias: 4 cabeças\. Cabeças do lote: 4/)).toBeInTheDocument();
  });

  it('reversão pendente referenciando a idempotency_key do nascimento já sincronizado também o tira', async () => {
    const p = criarPacoteFalso({
      farmId: FAZENDA_A, userId: ADMIN_A,
      conjuntos: { nascimentos: [{ ...nasc('srv-2', '2026-03-01', NEL, 'macho', 4), idempotency_key: 'chave-rev-1' }] },
    });
    await gravarPacote(p, { farmId: FAZENDA_A, userId: ADMIN_A });
    await enfileirar('nascimento_reverter', { birth_id: 'chave-rev-1', farm_id: FAZENDA_A, lot_id: LOTE, quantity: 4 }, { id: 'rev-x', farmId: FAZENDA_A });
    render(<LotDetailsModal isOpen onClose={() => {}} escopo={ESCOPO} lot={{ id: LOTE, name: 'Recria', animal_count: 0 }} deaths={[]} />);
    expect(await screen.findByText(/Nenhum nascimento registrado neste lote/)).toBeInTheDocument();
  });
});

describe('toda morte aparece na composição', () => {
  beforeEach(() => { limparOutboxFalsa(); });

  it('morte de animal nascido antes dos nascimentos registrados vira linha própria (não só nota de rodapé) e não desconta nascimentos', async () => {
    render(
      <LotDetailsModal isOpen onClose={() => {}} escopo={ESCOPO}
        lot={{ id: LOTE, name: 'Recria', animal_count: 8 }}
        deaths={[morte({ quantity: 2, breed_id: ANG, sex: 'femea', death_date: '2026-06-01' })]} />,
    );
    expect(await screen.findByText(/Mortes de animais que não constam nos nascimentos/)).toBeInTheDocument();
    expect(screen.getByText('−2')).toBeInTheDocument();
    expect(screen.getByText(/últimos 365 dias: 10 cabeças/)).toBeInTheDocument(); // nascimentos intactos
  });
});
