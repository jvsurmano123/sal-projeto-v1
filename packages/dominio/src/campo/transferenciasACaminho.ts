import { cabecasDoLote, retiroDoPasto } from './apoio.ts';
import type { PacoteDoCampo } from './pacoteDoCampo.ts';
import { transferenciasPendentes } from './transferenciaPendente.ts';

export type LoteACaminho = {
  readonly eventoId: string;
  readonly loteId: string;
  readonly nome: string;
  readonly cabecas: number;
  readonly ficamNaOrigem: number;
  readonly retiroDeOrigemId: string | null;
  readonly retiroDeDestinoId: string | null;
};

export type ACaminhoNosRetiros = {
  readonly partindo: ReadonlyArray<LoteACaminho>;
  readonly chegando: ReadonlyArray<LoteACaminho>;
};

export function lotesACaminhoNoPacote(pacote: PacoteDoCampo): ReadonlyArray<LoteACaminho> {
  return transferenciasPendentes(pacote).map((pendente) => {
    const lote = pacote.lotes.find(({ id }) => id === pendente.loteId);
    const noLote = lote === undefined ? pendente.cabecas : cabecasDoLote(lote);
    return {
      eventoId: pendente.eventoId,
      loteId: pendente.loteId,
      nome: lote?.nome ?? 'Lote',
      cabecas: pendente.cabecas,
      ficamNaOrigem: Math.max(noLote - pendente.cabecas, 0),
      retiroDeOrigemId: retiroDoPasto(pacote, pendente.pastoDeOrigemId) ?? null,
      retiroDeDestinoId: retiroDoPasto(pacote, pendente.pastosDeDestino[0] ?? null) ?? null,
    };
  });
}

export function lotesACaminhoNosRetiros(pacote: PacoteDoCampo, retiros: ReadonlyArray<string>): ACaminhoNosRetiros {
  const todos = lotesACaminhoNoPacote(pacote);
  const dentro = (retiroId: string | null) => retiroId !== null && retiros.includes(retiroId);
  return {
    partindo: todos.filter(({ retiroDeOrigemId }) => dentro(retiroDeOrigemId)),
    chegando: todos.filter(
      ({ retiroDeOrigemId, retiroDeDestinoId }) => dentro(retiroDeDestinoId) && !dentro(retiroDeOrigemId),
    ),
  };
}
