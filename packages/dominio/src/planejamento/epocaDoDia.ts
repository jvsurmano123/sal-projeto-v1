import type { DiaDaFazenda } from '../compartilhado/datas.ts';
import type { Dias } from '../compartilhado/dias.ts';
import type { MesDoAno } from '../compartilhado/mesDoAno.ts';
import { sucesso, type Resultado } from '../compartilhado/resultado.ts';
import type { Epoca } from '../pastagem/epoca.ts';
import { calendarioDasEpocas, type ErroDoCalendarioDasEpocas } from './calendarioDasEpocas.ts';

export type EpocaDoDiaInformada = {
  readonly dia: DiaDaFazenda;
  readonly mesDeInicioDasAguas: MesDoAno;
  readonly diasDeSafra: Dias;
};

const INICIO_DO_MES_NO_DIA = 5;
const FIM_DO_MES_NO_DIA = 7;

export function epocaDoDia({
  dia,
  mesDeInicioDasAguas,
  diasDeSafra,
}: EpocaDoDiaInformada): Resultado<Epoca, ErroDoCalendarioDasEpocas> {
  const ano = Number(dia.slice(0, INICIO_DO_MES_NO_DIA - 1));
  const mes = Number(dia.slice(INICIO_DO_MES_NO_DIA, FIM_DO_MES_NO_DIA));
  const calendario = calendarioDasEpocas({ ano, mesDeInicioDasAguas, diasDeSafra });
  if (!calendario.ok) {
    return calendario;
  }
  return sucesso(calendario.valor.epocas.aguas.meses.some((mesDasAguas) => mesDasAguas === mes) ? 'aguas' : 'seca');
}

export function diasDeSafraMaisUsados(diasDosPastos: ReadonlyArray<Dias>): Dias | undefined {
  const contagem = new Map<Dias, number>();
  for (const dias of diasDosPastos) {
    contagem.set(dias, (contagem.get(dias) ?? 0) + 1);
  }
  let maisUsados: Dias | undefined;
  for (const [dias, vezes] of contagem) {
    if (maisUsados === undefined || vezes > (contagem.get(maisUsados) ?? 0)) {
      maisUsados = dias;
    }
  }
  return maisUsados;
}
