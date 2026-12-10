import type { EventoDaEpoca, LoteDaEpoca } from '../rebanho/efetivoDaEpoca.ts';

export const CENARIO_DO_REBANHO_DA_EPOCA: {
  readonly lote: LoteDaEpoca;
  readonly eventos: ReadonlyArray<EventoDaEpoca>;
  readonly lotesExistentes: ReadonlyArray<string>;
  readonly inicio: string;
  readonly fim: string;
  readonly metaG: number;
  readonly entregueKg: number;
} = {
  lote: {
    id: '00000000-0000-4000-8000-000000000101',
    cabecasAtuais: 100,
    criadoEm: '2025-06-01',
  },
  eventos: [
    {
      id: '00000000-0000-4000-8000-000000000102',
      tipo: 'morte',
      diaFato: '2026-11-10',
      payload: { loteId: '00000000-0000-4000-8000-000000000101', cabecas: 10 },
    },
  ],
  lotesExistentes: ['00000000-0000-4000-8000-000000000101'],
  inicio: '2026-11-01',
  fim: '2026-11-30',
  metaG: 300,
  entregueKg: 500,
};
