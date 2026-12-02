import type { Cabecas, GadoDoLote } from '@central/dominio';
import type { GadoDoLoteAtivo, PastoDaConsulta } from './pastosDaLotacao.ts';

export type AvisoDaConsulta =
  | { readonly codigo: 'lote_sem_peso'; readonly loteId: string; readonly cabecas: Cabecas }
  | { readonly codigo: 'pasto_sem_parametros'; readonly pastoId: string; readonly cabecas: number }
  | {
      readonly codigo: 'lote_em_pasto_desconhecido';
      readonly loteId: string;
      readonly pastoId: string;
      readonly cabecas: number;
    };

export function avisosDaConsulta(
  pastos: ReadonlyArray<PastoDaConsulta>,
  gadoDosLotes: ReadonlyArray<GadoDoLoteAtivo>,
): ReadonlyArray<AvisoDaConsulta> {
  const conhecidos = new Set(pastos.map(({ pastoId }) => pastoId));
  return [
    ...pastos.flatMap((pasto) =>
      pasto.situacao === 'sem_parametros'
        ? [
            {
              codigo: 'pasto_sem_parametros' as const,
              pastoId: pasto.pastoId,
              cabecas: cabecasNoPasto(pasto.pastoId, gadoDosLotes),
            },
          ]
        : [],
    ),
    ...gadoDosLotes.flatMap((gadoDoLote) => avisosDoLote(gadoDoLote, conhecidos)),
  ];
}

export function cabecasNoPasto(pastoId: string, gadoDosLotes: ReadonlyArray<GadoDoLoteAtivo>): number {
  return gadoDosLotes
    .filter(({ lote }) => lote.local.tipo === 'pasto' && lote.local.pastoId === pastoId)
    .reduce((total, { gado }) => total + cabecasDoGado(gado), 0);
}

function avisosDoLote(
  { lote, gado }: GadoDoLoteAtivo,
  pastosConhecidos: ReadonlySet<string>,
): ReadonlyArray<AvisoDaConsulta> {
  const { local } = lote;
  if (local.tipo === 'pasto' && !pastosConhecidos.has(local.pastoId)) {
    return [
      {
        codigo: 'lote_em_pasto_desconhecido',
        loteId: lote.loteId,
        pastoId: local.pastoId,
        cabecas: cabecasDoGado(gado),
      },
    ];
  }
  return gado.situacao === 'sem_peso' ? [{ codigo: 'lote_sem_peso', loteId: lote.loteId, cabecas: gado.cabecas }] : [];
}

function cabecasDoGado(gado: GadoDoLote): number {
  switch (gado.situacao) {
    case 'com_peso':
      return gado.gado.cabecas;
    case 'sem_peso':
      return gado.cabecas;
    case 'sem_cabecas':
      return 0;
  }
}
