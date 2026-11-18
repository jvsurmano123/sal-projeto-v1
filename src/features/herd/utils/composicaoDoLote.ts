import type { DeathRecord } from '@/types';
import type { ItemNascimentoPorRaca } from './lotesLocais';

type MorteMinima = Pick<DeathRecord, 'lot_id' | 'quantity' | 'death_date' | 'breed_id' | 'sex'>;

export interface LinhaComposicao {
  breed_id: string;
  breed_name: string;
  sex: 'macho' | 'femea';
  /** Nascimentos do grupo na janela do pacote. */
  nascidos: number;
  /** Mortes classificadas (mesma raça e sexo) abatidas deste grupo. */
  mortes: number;
  /** nascidos - mortes (nunca negativo: o excedente vai para `mortesSemClassificacao`). */
  quantity: number;
}

export interface ComposicaoDoLote {
  linhas: LinhaComposicao[];
  /** Total de nascimentos do lote na janela (antes das mortes). */
  totalNascimentos: number;
  /** Mortes que reduziram uma linha (raça e sexo conhecidos e com saldo). */
  mortesAbatidas: number;
  /** Mortes sem raça e/ou sem sexo, sem grupo correspondente ou acima do saldo do grupo. */
  mortesSemClassificacao: number;
  /** Mortes anteriores ao nascimento mais antigo do detalhamento: não descontam nascimentos. */
  mortesForaDaJanela: number;
  /** Estimativa de cabeças a partir dos nascimentos: nascimentos - todas as mortes dentro da janela. */
  totalEstimado: number;
  /** animal_count do lote - totalEstimado. >0: não classificadas; <0: composição excede o lote. */
  diferenca: number;
  /** Cabeças do lote que a composição não explica (>= 0). */
  naoClassificadas: number;
  /** Cabeças a mais na composição do que no lote (>= 0). */
  excedente: number;
}

/**
 * Composição estimada do lote por raça + sexo a partir dos nascimentos da
 * janela do pacote, descontando as mortes do lote. Toda morte do lote cai em
 * exatamente um destino: abate uma linha, vai para "sem classificação" ou é
 * sinalizada como fora da janela (nasceu antes do nascimento mais antigo).
 * Não há `Math.max` mascarando divergência entre grupos.
 */
export function calcularComposicaoDoLote(params: {
  breakdown: readonly ItemNascimentoPorRaca[];
  mortes: readonly MorteMinima[];
  loteId: string | null | undefined;
  animalCount: number;
  /** Data (AAAA-MM-DD) do nascimento mais antigo do detalhamento. */
  primeiroNascimento: string | null;
}): ComposicaoDoLote {
  const { breakdown, mortes, loteId, animalCount, primeiroNascimento } = params;
  const linhas: LinhaComposicao[] = breakdown.map((b) => ({
    breed_id: b.breed_id,
    breed_name: b.breed_name,
    sex: b.sex,
    nascidos: b.quantity,
    mortes: 0,
    quantity: b.quantity,
  }));

  let mortesAbatidas = 0;
  let mortesSemClassificacao = 0;
  let mortesForaDaJanela = 0;

  for (const m of mortes) {
    if (!loteId || m.lot_id !== loteId) continue;
    const qtd = Number(m.quantity) || 0;
    if (qtd <= 0) continue;

    const data = (m.death_date ?? '').slice(0, 10);
    if (primeiroNascimento && data && data < primeiroNascimento.slice(0, 10)) {
      mortesForaDaJanela += qtd;
      continue;
    }

    const linha =
      m.breed_id && m.sex
        ? linhas.find((l) => l.breed_id === m.breed_id && l.sex === m.sex)
        : undefined;
    if (!linha) {
      mortesSemClassificacao += qtd;
      continue;
    }
    const abate = Math.min(qtd, linha.quantity);
    linha.mortes += abate;
    linha.quantity -= abate;
    mortesAbatidas += abate;
    mortesSemClassificacao += qtd - abate;
  }

  const totalNascimentos = linhas.reduce((s, l) => s + l.nascidos, 0);
  const totalEstimado = totalNascimentos - mortesAbatidas - mortesSemClassificacao;
  const diferenca = animalCount - totalEstimado;

  return {
    linhas: linhas.filter((l) => l.nascidos > 0),
    totalNascimentos,
    mortesAbatidas,
    mortesSemClassificacao,
    mortesForaDaJanela,
    totalEstimado,
    diferenca,
    naoClassificadas: Math.max(0, diferenca),
    excedente: Math.max(0, -diferenca),
  };
}
