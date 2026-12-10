import {
  calendarioDasEpocas,
  diasDeSafraDaFazenda,
  falha,
  type CalendarioDasEpocas,
  type ErroDoCalendarioDasEpocas,
  type ParametrosDeManejo,
  type Resultado,
} from '@central/dominio';
import type { PastagemLida, PastoCalculado } from '../pastagem/pastosDaLotacao.ts';
import type { PadroesVigentes } from '../pastagem/portas.ts';

type PartesDoCalendario = {
  readonly ano: number;
  readonly manejo: ParametrosDeManejo;
  readonly calculados: ReadonlyArray<PastoCalculado>;
  readonly pastagem: PastagemLida;
  readonly padroes: PadroesVigentes;
};

export function calendarioDoPlanejamento(
  partes: PartesDoCalendario,
): Resultado<CalendarioDasEpocas, ErroDoCalendarioDasEpocas | { readonly codigo: 'fazenda_sem_pasto_com_parametros' }> {
  const diasDeSafra = diasDeSafraDaFazenda(
    partes.calculados.flatMap(({ pastoId, naLotacao }) => {
      const forrageiraId = partes.pastagem.parametros.find((parametro) => parametro.pastoId === pastoId)?.forrageiraId;
      const forrageira = partes.padroes.forrageiras.parametros.get(forrageiraId ?? '');
      return forrageira === undefined
        ? []
        : [{ diasDeSafra: forrageira.diasDeSafra, areaEfetiva: naLotacao.areaEfetiva }];
    }),
  );
  if (diasDeSafra === null) {
    return falha({ codigo: 'fazenda_sem_pasto_com_parametros' });
  }
  return calendarioDasEpocas({ ano: partes.ano, mesDeInicioDasAguas: partes.manejo.mesDeInicioDasAguas, diasDeSafra });
}
