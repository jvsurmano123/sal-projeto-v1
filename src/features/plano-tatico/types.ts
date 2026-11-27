/**
 * Plano tático (ver GLOSSARY.md e a issue #135).
 *
 * Contrato compartilhado entre o banco (tabelas `sistemas_terminacao` e
 * `entradas_planejadas`), o módulo de cálculo (`lib/planoTatico.ts`) e as telas.
 * Datas são dias locais no formato AAAA-MM-DD.
 */

export type SituacaoEntrada = 'planejada' | 'realizada' | 'cancelada';

export const SITUACOES_ENTRADA: ReadonlyArray<{ value: SituacaoEntrada; label: string }> = [
  { value: 'planejada', label: 'Planejada' },
  { value: 'realizada', label: 'Realizada' },
  { value: 'cancelada', label: 'Cancelada' },
];

/** Linha de `sistemas_terminacao`. */
export interface SistemaTerminacao {
  id: string;
  farm_id: string;
  nome: string;
  /** Dias de terminação padrão ao lançar uma entrada neste sistema. */
  dias_padrao: number | null;
  /** Máximo de cabeças ao mesmo tempo neste sistema (só alerta). */
  capacidade: number | null;
  ativo: boolean;
  created_at?: string;
  updated_at?: string;
}

/** Linha de `entradas_planejadas`. */
export interface EntradaPlanejada {
  id: string;
  farm_id: string;
  sistema_id: string;
  retiro_id: string | null;
  /** AAAA-MM-DD (planejada). */
  data_entrada: string;
  cabecas: number;
  /** Dias de terminação. */
  dias: number;
  categoria: string | null;
  sexo: 'macho' | 'femea' | null;
  peso_entrada_kg: number | null;
  gmd_kg: number | null;
  observacao: string | null;
  situacao: SituacaoEntrada;
  /** AAAA-MM-DD; obrigatória quando `situacao = 'realizada'`. */
  data_entrada_real: string | null;
  /** Obrigatória quando `situacao = 'realizada'`. */
  cabecas_reais: number | null;
  criado_por?: string | null;
  created_at?: string;
  updated_at?: string;
}

/** Números de um sistema num mês do cronograma. */
export interface NumerosDoSistemaNoMes {
  entram: number;
  saem: number;
  /** Cabeças em terminação no último dia do mês. */
  emTerminacao: number;
  /** Maior número de cabeças em terminação no mesmo dia dentro do mês. */
  pico: number;
  capacidade: number | null;
  /** `capacidade != null && pico > capacidade`. */
  acimaDaCapacidade: boolean;
}

/** Uma linha (mês) do Cronograma de abates. */
export interface MesDoCronograma {
  /** AAAA-MM */
  mes: string;
  entram: number;
  saem: number;
  emTerminacao: number;
  /** Por `sistema_id`; só sistemas com algum número no mês ou capacidade estourada. */
  porSistema: Record<string, NumerosDoSistemaNoMes>;
  /** Algum sistema passou da capacidade no mês. */
  acimaDaCapacidade: boolean;
}
