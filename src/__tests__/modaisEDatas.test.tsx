/**
 * Chave de idempotência nos modais de morte e nascimento (a mesma em novas
 * tentativas; nova ao reabrir) e datas locais com relógio falso às 22h em -04.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { resetIdbStore } from './setup';
import { DeathFormModal } from '@/features/mortality/components/DeathFormModal';
import { BirthFormModal } from '@/features/herd/components/BirthFormModal';
import { diaLocal, ehDiaFuturo, hojeLocal, lerDiaLocal } from '@/features/herd/utils/dataLocal';
import type { Breed, Lot, DeathInput, BirthInput } from '@/types';

// Select do Radix não abre no jsdom: troca por <select> nativo.
vi.mock('@/components/ui/select', async () => {
  const React = await import('react');
  const Select = ({ value, onValueChange, children, disabled }: {
    value?: string; onValueChange?: (v: string) => void; children?: React.ReactNode; disabled?: boolean;
  }) =>
    React.createElement(
      'select',
      { value: value ?? '', disabled, onChange: (e: React.ChangeEvent<HTMLSelectElement>) => onValueChange?.(e.target.value) },
      React.createElement('option', { value: '' }, '—'),
      children,
    );
  const Vazio = () => null;
  const Conteudo = ({ children }: { children?: React.ReactNode }) => React.createElement(React.Fragment, null, children);
  const Item = ({ value, children }: { value: string; children?: React.ReactNode }) =>
    React.createElement('option', { value }, children);
  return { Select, SelectTrigger: Vazio, SelectValue: Vazio, SelectContent: Conteudo, SelectItem: Item };
});

beforeEach(() => resetIdbStore());

// ─── Morte ───────────────────────────────────────────────────────────────────

describe('DeathFormModal: chave de idempotência', () => {
  const lote = { id: 'l1', name: 'Lote 1', animal_count: 10, farm_id: 'f1', breed_ids: [] } as unknown as Lot;

  function abrir(onRegister: (i: DeathInput) => Promise<boolean>, isOpen = true) {
    return render(
      <DeathFormModal isOpen={isOpen} onClose={() => {}} lots={[lote]} preselectedLotId="l1" onRegister={onRegister} isSubmitting={false} />,
    );
  }

  function registrar() {
    fireEvent.change(screen.getByPlaceholderText('Número de animais'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'REGISTRAR MORTE' }));
  }

  it('reaproveita a chave quando o envio falha e o usuário tenta de novo; reabrir gera outra', async () => {
    const onRegister = vi.fn<(i: DeathInput) => Promise<boolean>>().mockResolvedValue(false);
    const { rerender } = abrir(onRegister);

    registrar();
    await waitFor(() => expect(onRegister).toHaveBeenCalledTimes(1));
    registrar();
    await waitFor(() => expect(onRegister).toHaveBeenCalledTimes(2));

    const [primeira, segunda] = onRegister.mock.calls.map(([i]) => i.idempotency_key);
    expect(primeira).toBeTruthy();
    expect(segunda).toBe(primeira);

    // Fecha e reabre: registro novo, chave nova
    rerender(<DeathFormModal isOpen={false} onClose={() => {}} lots={[lote]} preselectedLotId="l1" onRegister={onRegister} isSubmitting={false} />);
    rerender(<DeathFormModal isOpen onClose={() => {}} lots={[lote]} preselectedLotId="l1" onRegister={onRegister} isSubmitting={false} />);
    registrar();
    await waitFor(() => expect(onRegister).toHaveBeenCalledTimes(3));
    expect(onRegister.mock.calls[2][0].idempotency_key).not.toBe(primeira);
  });
});

// ─── Nascimento ──────────────────────────────────────────────────────────────

describe('BirthFormModal: chave de idempotência', () => {
  const pastos = [{ id: 'p1', name: 'S 15' }];
  const racas = [{ id: 'b1', name: 'Nelore' }] as Breed[];

  function props(onSubmit: (i: BirthInput) => Promise<void>, isOpen = true) {
    return { isOpen, onClose: () => {}, onSubmit, pastures: pastos, breeds: racas, isSubmitting: false };
  }

  function registrar() {
    const [pasto, raca] = screen.getAllByRole('combobox');
    fireEvent.change(pasto, { target: { value: 'p1' } });
    fireEvent.change(raca, { target: { value: 'b1' } });
    fireEvent.change(screen.getByPlaceholderText('Qtd'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'REGISTRAR NASCIMENTO' }));
  }

  it('reaproveita a chave quando o envio falha e o usuário tenta de novo; reabrir gera outra', async () => {
    const onSubmit = vi.fn<(i: BirthInput) => Promise<void>>().mockRejectedValue(new Error('sem rede'));
    const { rerender } = render(<BirthFormModal {...props(onSubmit)} />);

    registrar();
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    registrar();
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));

    const [primeira, segunda] = onSubmit.mock.calls.map(([i]) => i.idempotency_key);
    expect(primeira).toBeTruthy();
    expect(segunda).toBe(primeira);

    rerender(<BirthFormModal {...props(onSubmit, false)} />);
    rerender(<BirthFormModal {...props(onSubmit, true)} />);
    registrar();
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(3));
    expect(onSubmit.mock.calls[2][0].idempotency_key).not.toBe(primeira);
  });
});

// ─── Datas locais com relógio falso ──────────────────────────────────────────

describe('Datas locais às 22h em -04 (America/Manaus, sem horário de verão)', () => {
  const tzOriginal = process.env.TZ;

  beforeEach(() => {
    process.env.TZ = 'America/Manaus';
    vi.useFakeTimers({ toFake: ['Date'] });
    // 18/11 02:00 UTC = 17/11 22:00 em -04: o UTC já virou o dia, o local não.
    vi.setSystemTime(new Date('2026-11-18T02:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    if (tzOriginal === undefined) delete process.env.TZ;
    else process.env.TZ = tzOriginal;
  });

  it('o fuso falso está valendo (sanidade do teste)', () => {
    expect(new Date().getTimezoneOffset()).toBe(240);
    expect(new Date().getHours()).toBe(22);
    expect(new Date().toISOString().slice(0, 10)).toBe('2026-11-18');
  });

  it('hojeLocal devolve o dia local, não o de UTC', () => {
    expect(hojeLocal()).toBe('2026-11-17');
    expect(diaLocal()).toBe('2026-11-17');
  });

  it('ehDiaFuturo: hoje não é futuro; amanhã (que já é "hoje" em UTC) é', () => {
    expect(ehDiaFuturo('2026-11-17')).toBe(false);
    expect(ehDiaFuturo('2026-11-18')).toBe(true);
    expect(ehDiaFuturo('2026-11-16')).toBe(false);
    expect(ehDiaFuturo(null)).toBe(false);
  });

  it('lerDiaLocal lê AAAA-MM-DD como meia-noite local (não cai no dia anterior)', () => {
    const d = lerDiaLocal('2026-11-17')!;
    expect(d.getDate()).toBe(17);
    expect(d.getMonth()).toBe(10);
    // new Date('AAAA-MM-DD') seria UTC e, em -04, cairia no dia 16
    expect(new Date('2026-11-17').getDate()).toBe(16);
  });
});
