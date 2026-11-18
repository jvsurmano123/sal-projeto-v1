import { describe, it, expect } from 'vitest';
import { calcularComposicaoDoLote } from '@/features/herd/utils/composicaoDoLote';

const breakdown = [
  { breed_id: 'ang', breed_name: 'Angus', sex: 'femea' as const, quantity: 10 },
  { breed_id: 'ang', breed_name: 'Angus', sex: 'macho' as const, quantity: 5 },
  { breed_id: 'nel', breed_name: 'Nelore', sex: 'femea' as const, quantity: 8 },
];
const base = { breakdown, loteId: 'L1', animalCount: 23, primeiroNascimento: '2026-03-01' };
const morte = (o: Record<string, unknown>) => ({
  lot_id: 'L1', quantity: 1, death_date: '2026-06-01', breed_id: null, sex: null, ...o,
}) as never;

describe('calcularComposicaoDoLote', () => {
  it('sem mortes: soma os nascimentos', () => {
    const r = calcularComposicaoDoLote({ ...base, mortes: [] });
    expect(r.totalEstimado).toBe(23);
    expect(r.diferenca).toBe(0);
    expect(r.naoClassificadas).toBe(0);
  });

  it('morte com raça e sexo abate a linha certa', () => {
    const r = calcularComposicaoDoLote({ ...base, mortes: [morte({ breed_id: 'ang', sex: 'femea', quantity: 2 })] });
    expect(r.linhas.find((l) => l.breed_id === 'ang' && l.sex === 'femea')?.quantity).toBe(8);
    expect(r.mortesAbatidas).toBe(2);
    expect(r.totalEstimado).toBe(21);
  });

  it('dois grupos da mesma raça com sexos diferentes não se misturam', () => {
    const r = calcularComposicaoDoLote({ ...base, mortes: [morte({ breed_id: 'ang', sex: 'macho', quantity: 3 })] });
    expect(r.linhas.find((l) => l.sex === 'macho')?.quantity).toBe(2);
    expect(r.linhas.find((l) => l.breed_id === 'ang' && l.sex === 'femea')?.quantity).toBe(10);
  });

  it('morte sem raça vai para sem classificação', () => {
    const r = calcularComposicaoDoLote({ ...base, mortes: [morte({ sex: 'femea', quantity: 2 })] });
    expect(r.mortesSemClassificacao).toBe(2);
    expect(r.totalEstimado).toBe(21);
  });

  it('morte sem sexo vai para sem classificação (chave nunca casa)', () => {
    const r = calcularComposicaoDoLote({ ...base, mortes: [morte({ breed_id: 'ang', quantity: 1 })] });
    expect(r.mortesSemClassificacao).toBe(1);
    expect(r.mortesAbatidas).toBe(0);
  });

  it('morte sem raça e sem sexo vai para sem classificação', () => {
    const r = calcularComposicaoDoLote({ ...base, mortes: [morte({ quantity: 4 })] });
    expect(r.mortesSemClassificacao).toBe(4);
    expect(r.totalEstimado).toBe(19);
  });

  it('morte antes do nascimento mais antigo não desconta nascimentos e é sinalizada', () => {
    const r = calcularComposicaoDoLote({
      ...base,
      mortes: [morte({ breed_id: 'ang', sex: 'femea', quantity: 5, death_date: '2026-01-10' })],
    });
    expect(r.mortesForaDaJanela).toBe(5);
    expect(r.mortesAbatidas).toBe(0);
    expect(r.totalEstimado).toBe(23);
  });

  it('morte acima do saldo do grupo: excedente vai para sem classificação (sem mascarar)', () => {
    const r = calcularComposicaoDoLote({ ...base, mortes: [morte({ breed_id: 'nel', sex: 'femea', quantity: 10 })] });
    expect(r.linhas.find((l) => l.breed_id === 'nel')?.quantity).toBe(0);
    expect(r.mortesAbatidas).toBe(8);
    expect(r.mortesSemClassificacao).toBe(2);
    expect(r.totalEstimado).toBe(13);
  });

  it('ignora mortes de outros lotes', () => {
    const r = calcularComposicaoDoLote({ ...base, mortes: [morte({ lot_id: 'L2', quantity: 9 })] });
    expect(r.totalEstimado).toBe(23);
  });

  it('toda morte do lote vai para algum destino', () => {
    const mortes = [
      morte({ breed_id: 'ang', sex: 'femea', quantity: 2 }),
      morte({ quantity: 3 }),
      morte({ breed_id: 'nel', quantity: 1 }),
      morte({ breed_id: 'ang', sex: 'macho', quantity: 4, death_date: '2025-12-31' }),
    ];
    const r = calcularComposicaoDoLote({ ...base, mortes });
    expect(r.mortesAbatidas + r.mortesSemClassificacao + r.mortesForaDaJanela).toBe(10);
    expect(r.totalNascimentos - r.totalEstimado).toBe(r.mortesAbatidas + r.mortesSemClassificacao);
  });

  it('divergência vs animal_count: não classificadas e excedente', () => {
    const mais = calcularComposicaoDoLote({ ...base, animalCount: 30, mortes: [] });
    expect(mais.naoClassificadas).toBe(7);
    expect(mais.excedente).toBe(0);
    const menos = calcularComposicaoDoLote({ ...base, animalCount: 20, mortes: [] });
    expect(menos.excedente).toBe(3);
    expect(menos.naoClassificadas).toBe(0);
  });
  it('por grupo: morte anterior ao primeiro nascimento DO GRUPO não abate o grupo, mesmo dentro da janela do lote', () => {
    const r = calcularComposicaoDoLote({
      ...base,
      primeiroNascimentoPorGrupo: { 'ang:femea': '2026-05-01', 'ang:macho': '2026-03-01', 'nel:femea': '2026-03-01' },
      mortes: [
        morte({ breed_id: 'ang', sex: 'femea', quantity: 3, death_date: '2026-04-10' }),
        morte({ breed_id: 'ang', sex: 'macho', quantity: 2, death_date: '2026-04-10' }),
      ],
    });
    expect(r.linhas.find((l) => l.breed_id === 'ang' && l.sex === 'femea')?.quantity).toBe(10);
    expect(r.linhas.find((l) => l.breed_id === 'ang' && l.sex === 'macho')?.quantity).toBe(3);
    expect(r.mortesForaDaJanela).toBe(3);
    expect(r.mortesAbatidas).toBe(2);
  });

  it('totalEstimado nunca fica negativo', () => {
    const r = calcularComposicaoDoLote({ ...base, mortes: [morte({ quantity: 100 })] });
    expect(r.totalEstimado).toBe(0);
    expect(r.diferenca).toBe(23);
  });

  it("ignora morte com envio 'problema' (as cabeças já voltaram ao lote); 'aguardando' conta", () => {
    const r = calcularComposicaoDoLote({
      ...base,
      mortes: [
        morte({ breed_id: 'ang', sex: 'femea', quantity: 4, envio: 'problema' }),
        morte({ breed_id: 'ang', sex: 'femea', quantity: 2, envio: 'aguardando' }),
      ],
    });
    expect(r.mortesAbatidas).toBe(2);
    expect(r.totalEstimado).toBe(21);
  });
});
