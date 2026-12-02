import { siglaDoMes } from './formatos.ts';

const MESES_DAS_AGUAS_NA_FAIXA = 6;

const MESES_DO_ANO = 12;

export function mesDepois(mes: number, meses: number) {
  return ((mes - 1 + meses) % MESES_DO_ANO) + 1;
}

export function ehMesDasAguas(mes: number, mesDeInicioDasAguas: number) {
  const distancia = (mes - mesDeInicioDasAguas + MESES_DO_ANO) % MESES_DO_ANO;
  return distancia < MESES_DAS_AGUAS_NA_FAIXA;
}

export function FaixaDeEpocas({ mesDeInicioDasAguas }: { readonly mesDeInicioDasAguas: number }) {
  const fimDasAguas = mesDepois(mesDeInicioDasAguas, MESES_DAS_AGUAS_NA_FAIXA - 1);
  const inicioDaSeca = mesDepois(mesDeInicioDasAguas, MESES_DAS_AGUAS_NA_FAIXA);
  const fimDaSeca = mesDepois(mesDeInicioDasAguas, MESES_DO_ANO - 1);
  return (
    <div className="flex h-6 grow basis-0 gap-0.5">
      <span className="flex grow basis-0 items-center justify-center bg-status-info-soft text-xs leading-4 font-semibold text-status-info">
        Águas · {siglaDoMes(mesDeInicioDasAguas)} → {siglaDoMes(fimDasAguas)}
      </span>
      <span className="flex grow basis-0 items-center justify-center bg-status-warning-soft text-xs leading-4 font-semibold text-status-warning">
        Seca · {siglaDoMes(inicioDaSeca)} → {siglaDoMes(fimDaSeca)}
      </span>
    </div>
  );
}
