/**
 * Joins que o select do servidor fazia, montados em JS a partir das tabelas do
 * banco local (o pacote de campo manda cada tabela sem joins embutidos).
 */
import { ordenarPorNome } from '@/lib/bancoLocal';
import type { Breed, BirthDetail, DeathRecord, Lot, Pasture, Retiro, Supplement } from '@/types';

/** Tira o `escopo` local da linha (as telas trabalham com o formato do servidor). */
export function semEscopo<T extends { escopo?: unknown }>(linha: T): Omit<T, 'escopo'> {
  const { escopo: _escopo, ...resto } = linha;
  void _escopo;
  return resto;
}

export type LoteComJoins = Lot & {
  pastures: { name: string; retiro_id: string } | null;
  supplements: { name: string; consumption_g_day: number } | null;
};

/**
 * Equivale a `lots.select('*, pastures(name, retiro_id), supplements(name, consumption_g_day)').order('name')`.
 * Lote cujo pasto não está no pacote (ex.: capataz de outro retiro) fica com `pastures: null`.
 */
export function montarLotes(
  lotes: readonly Lot[],
  pastos: readonly Pick<Pasture, 'id' | 'name' | 'retiro_id'>[],
  suplementos: readonly Pick<Supplement, 'id' | 'name' | 'consumption_g_day'>[],
): LoteComJoins[] {
  const pastoPorId = new Map(pastos.map((p) => [p.id, p]));
  const suplementoPorId = new Map(suplementos.map((s) => [s.id, s]));
  return ordenarPorNome(
    lotes.map((lote) => {
      const pasto = lote.pasture_id ? pastoPorId.get(lote.pasture_id) : undefined;
      const suplemento = lote.supplement_id ? suplementoPorId.get(lote.supplement_id) : undefined;
      return {
        ...lote,
        pastures: pasto ? { name: pasto.name, retiro_id: pasto.retiro_id } : null,
        supplements: suplemento ? { name: suplemento.name, consumption_g_day: suplemento.consumption_g_day } : null,
      };
    }),
  );
}

export type PastoComRetiro = Pasture & { retiros: Retiro | null };

/** Equivale a `pastures.select('*, retiros(*)').order('name')`. */
export function montarPastos(pastos: readonly Pasture[], retiros: readonly Retiro[]): PastoComRetiro[] {
  const retiroPorId = new Map(retiros.map((r) => [r.id, r]));
  return ordenarPorNome(pastos.map((p) => ({ ...p, retiros: retiroPorId.get(p.retiro_id) ?? null })));
}

/**
 * Mortes como `listar_mortes` devolvia: com `lots(name, pasture_id)` e da mais
 * recente para a mais antiga (`created_at` desc).
 */
export function montarMortes(
  mortes: readonly Omit<DeathRecord, 'lots'>[],
  lotes: readonly Pick<Lot, 'id' | 'name' | 'pasture_id'>[],
): DeathRecord[] {
  const lotePorId = new Map(lotes.map((l) => [l.id, l]));
  return mortes
    .map((m) => {
      const lote = lotePorId.get(m.lot_id);
      return {
        ...m,
        lots: lote ? { name: lote.name, pasture_id: lote.pasture_id ?? '' } : null,
      } as DeathRecord;
    })
    .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
}

export interface ItemNascimentoPorRaca {
  breed_id: string;
  breed_name: string;
  sex: 'macho' | 'femea';
  quantity: number;
}

/** Soma os detalhes de nascimento por raça + sexo ("15 Fêmeas Angus"), em ordem de raça e sexo. */
export function agregarNascimentosPorRaca(
  detalhes: readonly Pick<BirthDetail, 'breed_id' | 'sex' | 'quantity'>[],
  racas: readonly Pick<Breed, 'id' | 'name'>[],
): ItemNascimentoPorRaca[] {
  const nomePorId = new Map(racas.map((r) => [r.id, r.name]));
  const mapa = new Map<string, ItemNascimentoPorRaca>();
  for (const d of detalhes) {
    const chave = `${d.breed_id}:${d.sex}`;
    const existente = mapa.get(chave);
    if (existente) existente.quantity += d.quantity;
    else {
      mapa.set(chave, {
        breed_id: d.breed_id,
        breed_name: nomePorId.get(d.breed_id) || 'Desconhecida',
        sex: d.sex,
        quantity: d.quantity,
      });
    }
  }
  return Array.from(mapa.values()).sort(
    (a, b) => a.breed_name.localeCompare(b.breed_name, 'pt-BR') || a.sex.localeCompare(b.sex, 'pt-BR'),
  );
}
