export const EXEMPLO_DA_DISTRIBUICAO_VERSAO_1 = {
  id: '0190f3a2-7c4e-7a10-9b1d-0000000000e1',
  fazendaId: '0190f3a2-7c4e-7a10-9b1d-0000000000fa',
  diaFato: '2026-12-02',
  registradoEm: '2026-12-02T09:00:00-04:00',
  payloadVersao: 1,
  regraVersao: '2',
  versoesConhecidas: {},
  tipo: 'distribuicao',
  payload: {
    cochoId: '0190f3a2-7c4e-7a10-9b1d-0000000000c1',
    loteId: '0190f3a2-7c4e-7a10-9b1d-0000000000d1',
    suplemento: '0190f3a2-7c4e-7a10-9b1d-0000000000f1',
    sacos: 7,
    sacosDaInstrucao: 9,
  },
} as const;

export const EXEMPLO_DA_DISTRIBUICAO_VERSAO_2 = {
  ...EXEMPLO_DA_DISTRIBUICAO_VERSAO_1,
  id: '0190f3a2-7c4e-7a10-9b1d-0000000000e2',
  payloadVersao: 2,
  payload: {
    ...EXEMPLO_DA_DISTRIBUICAO_VERSAO_1.payload,
    modo: 'hoje',
    detalhes: {
      problemas: [{ tipo: 'reservatorio', sacosAntes: 2, sacosColocados: 1 }],
      observacao: null,
      local: null,
    },
  },
} as const;

export const EXEMPLO_DA_DISTRIBUICAO_VERSAO_3 = {
  ...EXEMPLO_DA_DISTRIBUICAO_VERSAO_1,
  id: '0190f3a2-7c4e-7a10-9b1d-0000000000e3',
  payloadVersao: 3,
  payload: {
    cochoId: EXEMPLO_DA_DISTRIBUICAO_VERSAO_1.payload.cochoId,
    loteId: EXEMPLO_DA_DISTRIBUICAO_VERSAO_1.payload.loteId,
    suplementoId: EXEMPLO_DA_DISTRIBUICAO_VERSAO_1.payload.suplemento,
    sacos: 7,
    instrucaoSacos: 9,
    modo: 'hoje',
    detalhes: {
      cochoRuim: false,
      reservatorio: { sacosAntes: 2, sacosColocados: 1 },
      observacao: null,
      local: null,
    },
  },
} as const;

export const EXEMPLOS_POR_VERSAO = {
  1: EXEMPLO_DA_DISTRIBUICAO_VERSAO_1,
  2: EXEMPLO_DA_DISTRIBUICAO_VERSAO_2,
  3: EXEMPLO_DA_DISTRIBUICAO_VERSAO_3,
} as const;
