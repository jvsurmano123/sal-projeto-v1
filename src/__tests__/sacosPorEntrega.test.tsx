/**
 * Issue #18: a mesma entrega mostrava três números de sacos (card, tabela, totais).
 * Regra única: sacos da entrega = os GRAVADOS (cocho + reservatório). Só registro
 * antigo, sem sacos gravados, é estimado pelos kg e pelo peso do saco da fazenda.
 */
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { DistributionCard } from '@/features/reports/components/DistributionCard';
import { DistributionTable } from '@/features/reports/components/DistributionTable';
import { sacosDaEntrega, totalKgEntregue, PESO_SACO_PADRAO_KG, pesoDoSacoDaFazenda } from '@/features/reports/utils/sacos';
import { sacosDaDistribuicao } from '@/features/dashboard/utils/calculosDashboard';
import type { Farm } from '@/types';

// 2 sacos no cocho + 1 no reservatório = 3, 90 kg (saco era 30 kg na época).
// Hoje o saco da fazenda é de 25 kg: ceil(90 / 25) = 4 (o erro antigo do card).
const entrega = {
  id: 'd1',
  lot_id: 'l1',
  delivery_date: '2026-11-10T15:00:00+00:00',
  amount_delivered_kg: 90,
  cocho_bags_added: 2,
  reservoir_bags_added: 1,
  has_reservoir: true,
  reservoir_bags_before: 5,
  cocho_quality: 'good',
  pastureInfo: { name: 'Pasto Alto' },
  retiroInfo: { name: 'Retiro Sede' },
};
const fazendaSaco25 = { id: 'f1', bag_weight_kg: 25 } as Farm;

describe('sacos da entrega: uma definição só', () => {
  it('usa os sacos gravados (cocho + reservatório), ignorando o peso atual do saco', () => {
    expect(sacosDaEntrega(entrega, 25)).toBe(3);
    expect(sacosDaEntrega(entrega, 30)).toBe(3);
    expect(sacosDaEntrega(entrega, 50)).toBe(3);
  });

  it('trocar o peso do saco da fazenda não muda registro que já tem sacos gravados', () => {
    const totais = [20, 25, 30, 40].map((peso) => sacosDaEntrega(entrega, peso));
    expect(new Set(totais)).toEqual(new Set([3]));
  });

  it('só estima por kg quando não há nenhum saco gravado (registro antigo)', () => {
    expect(sacosDaEntrega({ amount_delivered_kg: 90 }, 30)).toBe(3);
    expect(sacosDaEntrega({ amount_delivered_kg: 90, cocho_bags_added: null, reservoir_bags_added: null }, 25)).toBe(4);
    // Só o reservatório gravado: continua valendo o gravado.
    expect(sacosDaEntrega({ amount_delivered_kg: 90, cocho_bags_added: null, reservoir_bags_added: 1 }, 25)).toBe(1);
  });

  it('peso do saco inválido cai no padrão (30 kg), igual em todo lugar', () => {
    expect(PESO_SACO_PADRAO_KG).toBe(30);
    expect(pesoDoSacoDaFazenda(null)).toBe(30);
    expect(pesoDoSacoDaFazenda({ bag_weight_kg: 0 })).toBe(30);
    expect(pesoDoSacoDaFazenda({ bag_weight_kg: 25 })).toBe(25);
    expect(sacosDaEntrega({ amount_delivered_kg: 90 }, 0)).toBe(3);
  });

  it('o Dashboard usa a mesma função (mesmo número para a mesma entrega)', () => {
    for (const peso of [20, 25, 30]) {
      expect(sacosDaDistribuicao(entrega, peso)).toBe(sacosDaEntrega(entrega, peso));
    }
    const antiga = { amount_delivered_kg: 100 };
    expect(sacosDaDistribuicao(antiga, 50)).toBe(sacosDaEntrega(antiga, 50));
  });

  it('o kg total soma o kg gravado, não sacos x peso atual', () => {
    expect(totalKgEntregue([entrega])).toBe(90);
  });
});

describe('card (celular), tabela (desktop) e total mostram o mesmo número', () => {
  it('card: "Abastecido" = 3 sacos (não 4), com o detalhe do cocho à parte', () => {
    render(
      <DistributionCard record={entrega} isSelected={false} onToggle={() => {}} onDelete={() => {}} isAdmin={false} farm={fazendaSaco25} />,
    );
    const abastecido = screen.getByText('Abastecido').parentElement as HTMLElement;
    expect(abastecido.textContent).toContain('3 sacos');
    expect(abastecido.textContent).not.toContain('4 sacos');
    expect(screen.getByText('Sacos no Cocho').parentElement?.textContent).toContain('2 sacos');
  });

  it('tabela: coluna "Sacos" = 3 (cocho + reservatório), com a decomposição visível', () => {
    render(
      <DistributionTable records={[entrega]} selectedIds={new Set()} onToggle={() => {}} onDelete={() => {}} isAdmin={false} bagWeight={25} />,
    );
    const linha = screen.getAllByRole('row')[1];
    const celulaSacos = within(linha).getByTestId('sacos-da-entrega');
    expect(celulaSacos.textContent).toContain('3');
    expect(celulaSacos.textContent).toContain('cocho 2');
    expect(celulaSacos.textContent).toContain('reserv. 1');
  });

  it('tabela sem reservatório: só o total, sem decomposição', () => {
    const semReserv = { ...entrega, has_reservoir: false, reservoir_bags_added: 0, cocho_bags_added: 4, amount_delivered_kg: 120 };
    render(
      <DistributionTable records={[semReserv]} selectedIds={new Set()} onToggle={() => {}} onDelete={() => {}} isAdmin={false} bagWeight={30} />,
    );
    const celula = within(screen.getAllByRole('row')[1]).getByTestId('sacos-da-entrega');
    expect(celula.textContent).toBe('4');
  });

  it('card, tabela e total de KPI concordam para a mesma entrega', () => {
    const kpi = [entrega].reduce((acc, r) => acc + sacosDaEntrega(r, 25), 0);
    const { container: c1 } = render(
      <DistributionCard record={entrega} isSelected={false} onToggle={() => {}} onDelete={() => {}} isAdmin={false} farm={fazendaSaco25} />,
    );
    const { container: c2 } = render(
      <DistributionTable records={[entrega]} selectedIds={new Set()} onToggle={() => {}} onDelete={() => {}} isAdmin={false} bagWeight={25} />,
    );
    expect(c1.textContent).toContain(`${kpi} sacos`);
    expect(within(c2 as HTMLElement).getByTestId('sacos-da-entrega').textContent).toContain(String(kpi));
  });
});
