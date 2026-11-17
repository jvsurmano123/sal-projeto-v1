/** Linhas do cadastro de lotes em massa: formato, linha vazia e validação. */
import { lerPeso, validarNovoLote } from '@/entities/lots/campos';

export interface BulkLotRow {
  name: string;
  animal_count: number;
  pasture_id: string;
  supplement_id: string;
  animal_category: string;
  animal_sex: string;
  /** Texto digitado (aceita decimais) */
  average_weight: string;
}

export const linhaEmMassaVazia = (): BulkLotRow => ({
  name: '',
  animal_count: 0,
  pasture_id: '',
  supplement_id: '',
  animal_category: '',
  animal_sex: '',
  average_weight: '',
});

/** A linha não tem nada preenchido (é ignorada ao salvar). */
export function linhaVazia(r: BulkLotRow): boolean {
  return !r.name.trim() && !r.pasture_id && !r.animal_count && !r.animal_category && !r.animal_sex && !r.average_weight.trim();
}

/**
 * Valida as linhas preenchidas. Devolve o erro da primeira linha inválida (com o
 * número da linha) ou `null`. Linhas totalmente vazias são ignoradas.
 * Cada pasto recebe um lote só (um lote ativo por pasto).
 */
export function validarLinhasEmMassa(
  rows: BulkLotRow[],
  lotePorPasto: Map<string, { name: string }>,
): string | null {
  const pastosUsados = new Map<string, number>();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (linhaVazia(r)) continue;
    const linha = `Linha ${i + 1}: `;
    const erro = validarNovoLote({
      name: r.name,
      pasture_id: r.pasture_id,
      animal_category: r.animal_category,
      animal_sex: r.animal_sex,
      average_weight_kg: lerPeso(r.average_weight),
    });
    if (erro) return linha + erro;
    if (!(r.animal_count > 0)) return linha + 'Informe a quantidade de animais.';
    const ocupante = lotePorPasto.get(r.pasture_id);
    if (ocupante) return `${linha}o pasto já tem o lote ativo “${ocupante.name}”. Transfira ou arquive o lote atual antes.`;
    const outra = pastosUsados.get(r.pasture_id);
    if (outra != null) return `${linha}o pasto já foi escolhido na linha ${outra + 1}. Cada pasto recebe um lote só.`;
    pastosUsados.set(r.pasture_id, i);
  }
  return null;
}
