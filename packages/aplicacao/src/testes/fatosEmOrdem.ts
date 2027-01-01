import type { FatoDoCampo } from '@central/dominio';
import { IDS_DO_CAMPO as I, pacoteDoCampoDeTeste } from '@central/dominio/testes';

export const SEM_PRODUTO_PRONTO = {
  suplementos: pacoteDoCampoDeTeste().suplementos.map((suplemento) => ({ ...suplemento, sacos: 0 })),
  camadas: [],
};

export function batida(sacos: number): FatoDoCampo {
  return {
    tipo: 'batida',
    payload: { suplementoId: I.mineral, formulaVersaoId: I.formulaV2, sacos, extras: [], observacao: null },
  };
}

export function distribuicao(sacos: number, cochoId: string = I.cochoBuriti): FatoDoCampo {
  return {
    tipo: 'distribuicao',
    payload: {
      cochoId,
      loteId: I.loteGarrotes,
      suplementoId: I.mineral,
      sacos,
      instrucaoSacos: 1,
      modo: 'hoje',
      detalhes: { cochoRuim: false, reservatorio: null, observacao: null, local: null },
    },
  };
}

export function compra(): FatoDoCampo {
  return {
    tipo: 'compra',
    payload: {
      loteId: null,
      novoNome: 'Comprados',
      pastoId: I.pastoBuriti,
      linhas: [
        {
          categoriaId: I.garrote,
          sexo: 'macho',
          era: '2025-06-01',
          racaId: I.nelore,
          racaFazendaId: null,
          cabecas: 20,
          pesoMedioKg: null,
        },
      ],
      gta: null,
    },
  };
}

export function morte(loteId: string, composicaoId: string): FatoDoCampo {
  return {
    tipo: 'morte',
    payload: { loteId, composicaoId, cabecas: 1, causaId: I.raiva, descricao: null, observacao: null },
  };
}
