/**
 * Monta o que o formulário de lote envia ao banco.
 *
 * - Insert de lote novo pode levar a quantidade inicial.
 * - Update comum nunca leva `animal_count` (a quantidade só muda por RPC).
 * - Campo limpo vai como `null` (o banco limpa o valor; `undefined` some do JSON).
 * - Suplemento "Nenhum" (`'none'`) vira `null`, nunca um uuid inválido.
 */
import { idOuNulo, lerPeso, textoOuNulo } from '@/entities/lots/campos';
import type { LotInput, LotUpdateInput } from '../services/herdService';

export interface FormularioLote {
  name: string;
  animalCount: number;
  pastureId: string;
  supplementId: string;
  animalCategory: string;
  animalSex: string;
  /** Texto digitado (aceita decimais, com vírgula ou ponto) */
  averageWeight: string;
  breedIds: string[];
}

export function formularioVazio(): FormularioLote {
  return {
    name: '',
    animalCount: 0,
    pastureId: '',
    supplementId: '',
    animalCategory: '',
    animalSex: '',
    averageWeight: '',
    breedIds: [],
  };
}

function camposComuns(f: FormularioLote) {
  return {
    name: f.name.trim(),
    pasture_id: idOuNulo(f.pastureId),
    supplement_id: idOuNulo(f.supplementId),
    animal_category: textoOuNulo(f.animalCategory),
    animal_sex: textoOuNulo(f.animalSex),
    average_weight_kg: lerPeso(f.averageWeight),
  };
}

/** Payload do insert de um lote novo (com a quantidade inicial). */
export function montarInsertDeLote(f: FormularioLote): Omit<LotInput, 'farm_id'> {
  return {
    ...camposComuns(f),
    animal_count: Math.max(0, Math.trunc(f.animalCount || 0)),
    breed_ids: f.breedIds.length > 0 ? f.breedIds : null,
  };
}

/** Payload do update comum: sem `animal_count`. */
export function montarUpdateDeLote(f: FormularioLote): LotUpdateInput {
  return {
    ...camposComuns(f),
    breed_ids: f.breedIds,
  };
}

/** A quantidade digitada na edição difere da quantidade atual do lote? */
export function quantidadeFoiAlterada(f: FormularioLote, quantidadeAtual: number | null | undefined): boolean {
  return Math.trunc(f.animalCount || 0) !== (quantidadeAtual ?? 0);
}
