import { criarDiaDaFazenda, type DiaDaFazenda } from '../compartilhado/datas.ts';
import { DIAS_DO_ANO, DIAS_MEDIOS_DO_MES, type Dias } from '../compartilhado/dias.ts';
import { marcar, type Marca } from '../compartilhado/marca.ts';
import { MESES_DO_ANO, mesDepoisDe, type MesDoAno } from '../compartilhado/mesDoAno.ts';
import { falha, sucesso, type Resultado } from '../compartilhado/resultado.ts';
import { diasDoMes } from '../nutricao/diasDoMes.ts';
import type { Epoca } from '../pastagem/epoca.ts';

const DIGITOS_DO_MES_E_DO_DIA = 2;

export type EpocaDoCalendario = {
  readonly meses: readonly MesDoAno[];
  readonly diasDaEpoca: number;
  readonly diasPorMes: number;
  readonly diasDeCalendario: readonly DiaDaFazenda[];
};

type CamposDoCalendario = {
  readonly ano: number;
  readonly epocas: Readonly<Record<Epoca, EpocaDoCalendario>>;
};

export type CalendarioDasEpocas = Marca<CamposDoCalendario, 'CalendarioDasEpocas'>;

export type InicioDoCalendario = {
  readonly ano: number;
  readonly mesDeInicioDasAguas: MesDoAno;
  readonly diasDeSafra: Dias;
};

export type ErroDoCalendarioDasEpocas =
  | { readonly codigo: 'ano_do_planejamento_invalido'; readonly informado: number }
  | { readonly codigo: 'epoca_sem_mes'; readonly diasDeSafra: Dias };

export function calendarioDasEpocas({
  ano,
  mesDeInicioDasAguas,
  diasDeSafra,
}: InicioDoCalendario): Resultado<CalendarioDasEpocas, ErroDoCalendarioDasEpocas> {
  if (!criarDiaDaFazenda(diaDoAno(ano, 1, 1)).ok) {
    return falha({ codigo: 'ano_do_planejamento_invalido', informado: ano });
  }
  const mesesDasAguas = Math.round(diasDeSafra / DIAS_MEDIOS_DO_MES);
  if (mesesDasAguas < 1 || mesesDasAguas >= MESES_DO_ANO) {
    return falha({ codigo: 'epoca_sem_mes', diasDeSafra });
  }
  const meses = Array.from({ length: MESES_DO_ANO }, (_, indice) => mesDepoisDe(mesDeInicioDasAguas, indice));
  return sucesso(
    marcar<CamposDoCalendario, 'CalendarioDasEpocas'>({
      ano,
      epocas: {
        aguas: epocaDoCalendario(ano, meses.slice(0, mesesDasAguas), diasDeSafra),
        seca: epocaDoCalendario(ano, meses.slice(mesesDasAguas), DIAS_DO_ANO - diasDeSafra),
      },
    }),
  );
}

function epocaDoCalendario(ano: number, meses: readonly MesDoAno[], diasDaEpoca: number): EpocaDoCalendario {
  const emOrdem = [...meses].sort((primeiro, segundo) => primeiro - segundo);
  return {
    meses,
    diasDaEpoca,
    diasPorMes: diasDaEpoca / meses.length,
    diasDeCalendario: emOrdem.flatMap((mes) => diasDoMesNoCalendario(ano, mes)),
  };
}

function diasDoMesNoCalendario(ano: number, mes: MesDoAno): DiaDaFazenda[] {
  return Array.from({ length: diasDoMes(ano, mes) }, (_, indice) =>
    marcar<string, 'DiaDaFazenda'>(diaDoAno(ano, mes, indice + 1)),
  );
}

function diaDoAno(ano: number, mes: number, dia: number): string {
  const doisDigitos = (numero: number) => String(numero).padStart(DIGITOS_DO_MES_E_DO_DIA, '0');
  return `${String(ano)}-${doisDigitos(mes)}-${doisDigitos(dia)}`;
}
