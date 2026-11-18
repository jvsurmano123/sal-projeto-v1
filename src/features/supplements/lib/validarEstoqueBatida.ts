/**
 * Validação da batida na tela de Fabricação, antes de ir para a outbox.
 * O servidor também barra (ESTOQUE_INSUFICIENTE), mas offline ele só responde
 * depois; aqui o saldo local já está na mão.
 */

export interface LinhaBatida {
  ingredient_id: string;
  name: string;
  quantity: number;
}

export interface InsumoSaldo {
  id: string;
  name: string;
  current_stock: number;
}

export interface FaltaDeEstoque {
  ingredientId: string;
  nome: string;
  /** Soma das linhas desse insumo, em kg. */
  necessarioKg: number;
  disponivelKg: number;
  faltaKg: number;
}

export interface ResultadoValidacaoEstoque {
  faltas: FaltaDeEstoque[];
  /** Insumos usados cujo saldo local já está negativo (inconsistente). */
  saldoNegativo: Array<{ ingredientId: string; nome: string; saldoKg: number }>;
}

/** Evita 0.30000000000000004 em somas de kg. */
const arred = (n: number) => Math.round(n * 1000) / 1000;

export const formatarKg = (n: number) =>
  n.toLocaleString('pt-BR', { maximumFractionDigits: 3 });

/** Soma as linhas por insumo (o servidor também soma repetidos) e compara com o saldo. */
export function validarEstoqueBatida(
  linhas: LinhaBatida[],
  insumos: InsumoSaldo[],
): ResultadoValidacaoEstoque {
  const porId = new Map(insumos.map((i) => [i.id, i]));
  const somas = new Map<string, { nome: string; kg: number }>();
  for (const l of linhas) {
    const atual = somas.get(l.ingredient_id);
    somas.set(l.ingredient_id, { nome: atual?.nome ?? l.name, kg: (atual?.kg ?? 0) + l.quantity });
  }

  const faltas: FaltaDeEstoque[] = [];
  const saldoNegativo: ResultadoValidacaoEstoque['saldoNegativo'] = [];
  for (const [ingredientId, { nome, kg }] of somas) {
    const insumo = porId.get(ingredientId);
    if (!insumo) continue; // insumo fora da lista local: o servidor decide
    const disponivel = Number(insumo.current_stock) || 0;
    const nomeFinal = insumo.name || nome;
    if (disponivel < 0) saldoNegativo.push({ ingredientId, nome: nomeFinal, saldoKg: disponivel });
    const necessario = arred(kg);
    if (necessario > Math.max(disponivel, 0)) {
      faltas.push({
        ingredientId,
        nome: nomeFinal,
        necessarioKg: necessario,
        disponivelKg: disponivel,
        faltaKg: arred(necessario - Math.max(disponivel, 0)),
      });
    }
  }
  return { faltas, saldoNegativo };
}

/** Texto do bloqueio: "Faltam X kg de <insumo>" (um por linha de insumo). */
export function mensagemFaltas(faltas: FaltaDeEstoque[]): string {
  return faltas.map((f) => `Faltam ${formatarKg(f.faltaKg)} kg de ${f.nome}`).join('; ');
}

export function mensagemSaldoNegativo(r: ResultadoValidacaoEstoque['saldoNegativo']): string {
  return `O saldo local de ${r.map((s) => s.nome).join(', ')} está negativo (inconsistente). Ele precisa de ajuste com internet na tela de Estoque.`;
}

/** Sacos inteiros que a batida rende (mesma conta da tela). */
export function calcularSacos(totalKg: number, pesoSacoKg: number): number {
  return Math.floor(totalKg / (pesoSacoKg > 0 ? pesoSacoKg : 30));
}

export function mensagemSacosZero(pesoSacoKg: number): string {
  return `O total não fecha nem 1 saco de ${pesoSacoKg > 0 ? pesoSacoKg : 30} kg — ajuste as quantidades ou o peso do saco`;
}
