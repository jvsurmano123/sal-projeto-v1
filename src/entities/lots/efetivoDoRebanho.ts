/**
 * Reconstrução do rebanho de um lote dia a dia — ÚNICA implementação, usada pelo
 * Dashboard (consumo g/cab/dia, Meta × Realizado, efetivo por mês), pelo PDF de
 * auditoria (meta), pelo PDF de desvios e pela aba DESVIOS do Excel.
 *
 * Como funciona: parte do `animal_count` de HOJE e volta no tempo, desfazendo tudo
 * o que mexeu no número de cabeças do lote:
 *   - transferências entre pastos (e o arquivamento do lote, que zera `animal_count`);
 *   - MORTES (`mortes.death_date`): ao voltar além da data da baixa, as cabeças voltam;
 *   - NASCIMENTOS (`nascimentos.birth_date`): ao voltar além da data, as cabeças saem.
 * Morte e nascimento mexem em `lots.animal_count` sem gerar transferência; ignorá-los
 * deixava um degrau permanente no efetivo de todos os dias anteriores à baixa.
 *
 * REGRA DO DIA: o dia D conta o efetivo da ABERTURA do dia. Um movimento de D (transferência,
 * morte ou nascimento) só pesa a partir de D+1. Ex.: 10 mortes em 10/11 -> 10/11 ainda
 * conta as 10 cabeças; 11/11 já não conta. Datas no fuso do aparelho (Brasília).
 */
import { comSaidaDoArquivamento, type MovimentoDeRebanho } from './arquivamento';

export interface LoteParaEfetivo {
  id?: string;
  animal_count?: number | null;
  pasture_id: string | null;
  created_at?: string | null;
  arquivado_em?: string | null;
  animais_ao_arquivar?: number | null;
}

/** Baixa por morte (`mortes`): `death_date` é um DIA (AAAA-MM-DD). */
export interface MorteParaEfetivo {
  lot_id: string;
  quantity: number;
  death_date: string;
}

/** Entrada por nascimento (`nascimentos`): `birth_date` é um DIA (AAAA-MM-DD). */
export interface NascimentoParaEfetivo {
  lot_id?: string | null;
  quantity: number;
  birth_date: string;
}

export interface FontesDeMovimento {
  transfers?: ReadonlyArray<MovimentoDeRebanho> | null;
  mortes?: ReadonlyArray<MorteParaEfetivo> | null;
  nascimentos?: ReadonlyArray<NascimentoParaEfetivo> | null;
}

/**
 * Um movimento visto de trás para frente: ao voltar no tempo e cruzar `instante`,
 * soma `volta` ao efetivo (positivo = o lote tinha MAIS cabeças antes).
 */
export interface MovimentoReverso {
  instante: number;
  volta: number;
}

/** Meia-noite local de um dia AAAA-MM-DD (ou do dia de um ISO que comece por ele). */
function inicioDoDia(dia: string): number {
  const [a, m, d] = dia.slice(0, 10).split('-').map(Number);
  return new Date(a, m - 1, d).getTime();
}

/**
 * Movimentos do lote, do mais recente para o mais antigo, prontos para a reconstrução.
 * Só entram as transferências do pasto do lote e as mortes/nascimentos DESTE lote.
 */
export function movimentosReversosDoLote(lote: LoteParaEfetivo, fontes: FontesDeMovimento): MovimentoReverso[] {
  const doPasto = (fontes.transfers ?? [])
    .filter((t) =>
      t.pasture_origem_id === lote.pasture_id ||
      (t.destinos ?? []).some((d) => d.pasture_destino_id === lote.pasture_id),
    )
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  // Lote arquivado: os animais zerados contam até a data do arquivamento
  const transferencias = comSaidaDoArquivamento({ ...lote, pasture_id: lote.pasture_id ?? null }, doPasto);

  const reversos: MovimentoReverso[] = transferencias.map((t) => {
    let volta = 0;
    if (t.pasture_origem_id === lote.pasture_id) volta += t.quantidade_total;
    const destino = t.destinos?.find((d) => d.pasture_destino_id === lote.pasture_id);
    if (destino) volta -= destino.quantidade;
    return { instante: new Date(t.created_at).getTime(), volta };
  });

  if (lote.id) {
    for (const m of fontes.mortes ?? []) {
      if (m.lot_id !== lote.id || !m.death_date || !(m.quantity > 0)) continue;
      reversos.push({ instante: inicioDoDia(m.death_date), volta: m.quantity });
    }
    for (const n of fontes.nascimentos ?? []) {
      if (n.lot_id !== lote.id || !n.birth_date || !(n.quantity > 0)) continue;
      reversos.push({ instante: inicioDoDia(n.birth_date), volta: -n.quantity });
    }
  }

  return reversos.sort((a, b) => b.instante - a.instante);
}

/**
 * Efetivo (cabeças) do lote em cada dia local de `inicio` a `fim`, inclusive.
 * `movimentos` deve incluir os posteriores a `fim` (a reconstrução parte do efetivo atual).
 * Dia anterior à criação do lote não existe (fica de fora). Nunca negativo.
 */
export function efetivoPorDia(
  lote: LoteParaEfetivo,
  movimentos: ReadonlyArray<MovimentoReverso>,
  inicio: Date,
  fim: Date,
): Array<{ dia: Date; efetivo: number }> {
  const dias: Date[] = [];
  const cursor = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate());
  while (cursor <= fim) {
    dias.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  let efetivo = lote.animal_count || 0;
  let idx = 0;
  const criadoEm = new Date(lote.created_at || '1970-01-01T00:00:00');
  const resultado: Array<{ dia: Date; efetivo: number }> = [];

  for (let i = dias.length - 1; i >= 0; i--) {
    const inicioDoDiaI = dias[i];
    const fimDoDia = new Date(inicioDoDiaI.getFullYear(), inicioDoDiaI.getMonth(), inicioDoDiaI.getDate(), 23, 59, 59);

    while (idx < movimentos.length && movimentos[idx].instante >= inicioDoDiaI.getTime()) {
      efetivo += movimentos[idx].volta;
      idx++;
    }

    if (fimDoDia >= criadoEm) resultado.push({ dia: inicioDoDiaI, efetivo: Math.max(0, efetivo) });
  }
  return resultado.reverse();
}

/** Animal-dia do lote entre `inicio` e `fim` (dias locais, inclusive). */
export function diasAnimalDoLote(
  lote: LoteParaEfetivo,
  movimentos: ReadonlyArray<MovimentoReverso>,
  inicio: Date,
  fim: Date,
): number {
  return efetivoPorDia(lote, movimentos, inicio, fim).reduce((soma, d) => soma + d.efetivo, 0);
}

/** Atalho: reconstrói os movimentos do lote e soma os animal-dias do período. */
export function diasAnimalNoPeriodo(
  lote: LoteParaEfetivo,
  fontes: FontesDeMovimento,
  inicio: Date,
  fim: Date,
): number {
  return diasAnimalDoLote(lote, movimentosReversosDoLote(lote, fontes), inicio, fim);
}
