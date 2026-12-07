export type EventoLido = {
  readonly id: string;
  readonly tipo: string;
  readonly dia_fato: string;
  readonly registrado_em: string;
  readonly autor_id: string;
  readonly payload: unknown;
};

export type EntregaLida = {
  readonly id: string;
  readonly entregue_em: string;
  readonly tipo: string;
  readonly ano: number | null;
  readonly numero: number;
};

export type VisitaLida = {
  readonly id: string;
  readonly dia: string;
  readonly hora: string;
  readonly objetivo: string;
  readonly consultor_id: string;
  readonly situacao: string;
};

export type AcaoLida = {
  readonly id: string;
  readonly titulo: string;
  readonly feita_em: string | null;
  readonly validada_em: string | null;
  readonly situacao: string;
};

export type AlertaLido = {
  readonly id: string;
  readonly titulo: string;
  readonly detalhe: string;
  readonly gravidade: string;
  readonly aberto_em: string;
  readonly situacao: string;
};

export type LidoDaLinhaDoTempo = {
  readonly hojeIso: string;
  readonly fuso: string;
  readonly autores: ReadonlyMap<string, string>;
  readonly pastos: ReadonlyMap<string, string>;
  readonly eventos: ReadonlyArray<EventoLido>;
  readonly entregas: ReadonlyArray<EntregaLida>;
  readonly visitas: ReadonlyArray<VisitaLida>;
  readonly acoes: ReadonlyArray<AcaoLida>;
  readonly alertas: ReadonlyArray<AlertaLido>;
};
