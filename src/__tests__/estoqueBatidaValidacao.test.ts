import { describe, it, expect } from 'vitest';
import {
  validarEstoqueBatida, decidirEstoqueBatida, mensagemFaltas, calcularSacos, mensagemSacosZero,
} from '@/features/supplements/lib/validarEstoqueBatida';
import { aplicarEfeitos, desfazerEfeitos, confirmarEfeitos, criarBancoLocalFalso } from '@/lib/outbox/otimista';
import type { EfeitoOtimista } from '@/lib/outbox/tipos';

const insumos = [
  { id: 'milho', name: 'Milho', current_stock: 100 },
  { id: 'ureia', name: 'Ureia', current_stock: 20 },
];

describe('validarEstoqueBatida', () => {
  it('caso feliz: sem faltas', () => {
    const r = validarEstoqueBatida([{ ingredient_id: 'milho', name: 'Milho', quantity: 100 }], insumos);
    expect(r.faltas).toEqual([]);
    expect(r.saldoNegativo).toEqual([]);
  });

  it('bloqueia quando excede o saldo e diz quanto falta', () => {
    const r = validarEstoqueBatida([{ ingredient_id: 'ureia', name: 'Ureia', quantity: 25.5 }], insumos);
    expect(r.faltas).toHaveLength(1);
    expect(r.faltas[0].faltaKg).toBe(5.5);
    expect(mensagemFaltas(r.faltas)).toBe('Faltam 5,5 kg de Ureia');
  });

  it('soma insumo repetido antes de comparar', () => {
    const r = validarEstoqueBatida([
      { ingredient_id: 'milho', name: 'Milho', quantity: 60 },
      { ingredient_id: 'milho', name: 'Milho', quantity: 60 },
    ], insumos);
    expect(r.faltas).toHaveLength(1);
    expect(r.faltas[0]).toMatchObject({ necessarioKg: 120, faltaKg: 20 });
  });

  it('saldo já negativo: avisa e bloqueia', () => {
    const r = validarEstoqueBatida(
      [{ ingredient_id: 'milho', name: 'Milho', quantity: 10 }],
      [{ id: 'milho', name: 'Milho', current_stock: -40 }],
    );
    expect(r.saldoNegativo).toEqual([{ ingredientId: 'milho', nome: 'Milho', saldoKg: -40 }]);
    expect(r.faltas[0].faltaKg).toBe(10);
  });
});

describe('sacos', () => {
  it('bagsEstimate 0 quando não fecha 1 saco', () => {
    expect(calcularSacos(29, 30)).toBe(0);
    expect(calcularSacos(60, 30)).toBe(2);
    expect(mensagemSacosZero(30)).toBe('O total não fecha nem 1 saco de 30 kg — ajuste as quantidades ou o peso do saco');
  });
});

describe('efeito otimista estoque_insumo com piso em 0', () => {
  const efeito = (deltaKg: number): EfeitoOtimista => ({ tipo: 'estoque_insumo', insumoId: 'milho', deltaKg });
  const banco = (stock: number) =>
    criarBancoLocalFalso({ supplement_ingredients: [{ id: 'milho', current_stock: stock }] });

  it('caso feliz inalterado (sem marca de negativo)', async () => {
    const b = banco(100);
    await aplicarEfeitos(b, 'i1', [efeito(-30)]);
    const l = b.linha('supplement_ingredients', 'milho')!;
    expect(l.current_stock).toBe(70);
    expect(l._estoqueNegativo).toBeUndefined();
    await desfazerEfeitos(b, 'i1', [efeito(-30)]);
    expect(b.linha('supplement_ingredients', 'milho')!.current_stock).toBe(100);
  });

  it('consumo maior que o saldo: fica em 0 e marca _estoqueNegativo', async () => {
    const b = banco(30);
    await aplicarEfeitos(b, 'i1', [efeito(-100)]);
    const l = b.linha('supplement_ingredients', 'milho')!;
    expect(l.current_stock).toBe(0);
    expect(l._estoqueNegativo).toBe(true);
  });

  it('desfazer devolve exatamente o aplicado e limpa marcas; idempotente', async () => {
    const b = banco(30);
    await aplicarEfeitos(b, 'i1', [efeito(-100)]);
    await aplicarEfeitos(b, 'i1', [efeito(-100)]); // idempotente
    expect(b.linha('supplement_ingredients', 'milho')!.current_stock).toBe(0);
    await desfazerEfeitos(b, 'i1', [efeito(-100)]);
    await desfazerEfeitos(b, 'i1', [efeito(-100)]);
    const l = b.linha('supplement_ingredients', 'milho')!;
    expect(l.current_stock).toBe(30);
    expect(l._estoqueNegativo).toBeUndefined();
    expect(l._aplicado).toBeUndefined();
  });

  it('dois itens: desfazer um reverte só o seu aplicado', async () => {
    const b = banco(50);
    await aplicarEfeitos(b, 'i1', [efeito(-40)]); // 10
    await aplicarEfeitos(b, 'i2', [efeito(-40)]); // aplica -10 -> 0
    expect(b.linha('supplement_ingredients', 'milho')!.current_stock).toBe(0);
    await desfazerEfeitos(b, 'i2', [efeito(-40)]);
    expect(b.linha('supplement_ingredients', 'milho')!.current_stock).toBe(10);
    await desfazerEfeitos(b, 'i1', [efeito(-40)]);
    expect(b.linha('supplement_ingredients', 'milho')!.current_stock).toBe(50);
  });

  it('confirmar mantém o saldo e limpa as marcas', async () => {
    const b = banco(30);
    await aplicarEfeitos(b, 'i1', [efeito(-100)]);
    await confirmarEfeitos(b, 'i1', [efeito(-100)]);
    const l = b.linha('supplement_ingredients', 'milho')!;
    expect(l.current_stock).toBe(0);
    expect(l._pendentes).toEqual([]);
    expect(l._aplicado).toBeUndefined();
    expect(l._estoqueNegativo).toBeUndefined();
  });

  it('entrada (delta positivo) não é limitada', async () => {
    const b = banco(-5);
    await aplicarEfeitos(b, 'i1', [efeito(20)]);
    expect(b.linha('supplement_ingredients', 'milho')!.current_stock).toBe(15);
  });
});

describe('decidirEstoqueBatida (papéis)', () => {
  const falta = validarEstoqueBatida([{ ingredient_id: 'ureia', name: 'Ureia', quantity: 25 }], insumos);
  const ok = validarEstoqueBatida([{ ingredient_id: 'milho', name: 'Milho', quantity: 10 }], insumos);
  const negativoComFalta = validarEstoqueBatida(
    [{ ingredient_id: 'milho', name: 'Milho', quantity: 10 }],
    [{ id: 'milho', name: 'Milho', current_stock: -40 }],
  );

  it('admin/controller: saldo insuficiente bloqueia e oferece entrada', () => {
    const d = decidirEstoqueBatida(falta, true);
    expect(d).toMatchObject({ bloquear: true, nivel: 'erro', oferecerEntrada: true });
    expect(d.mensagem).toContain('Faltam 5 kg de Ureia');
  });

  it('capataz: saldo insuficiente vira só aviso, sem bloquear nem atalho de entrada', () => {
    const d = decidirEstoqueBatida(falta, false);
    expect(d).toMatchObject({ bloquear: false, nivel: 'aviso', oferecerEntrada: false });
    expect(d.mensagem).toContain('Faltam 5 kg de Ureia');
  });

  it('sem falta: nada a mostrar', () => {
    expect(decidirEstoqueBatida(ok, true)).toMatchObject({ bloquear: false, mensagem: null });
  });

  it('saldo já negativo com falta: uma única mensagem combinada (sem toast duplo)', () => {
    const d = decidirEstoqueBatida(negativoComFalta, true);
    expect(d.bloquear).toBe(true);
    expect(d.mensagem).toContain('Faltam');
    expect(d.mensagem).toContain('negativo');
    expect(d.mensagem).not.toMatch(/\.\./);
    expect(decidirEstoqueBatida(negativoComFalta, false).mensagem).not.toMatch(/\.\./);
    expect(decidirEstoqueBatida(negativoComFalta, false).bloquear).toBe(false);
  });
});
