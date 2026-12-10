const TAMANHO_DO_MES = 7;
const DIA_DO_PRIMEIRO = '01';
const MEIO_DIA = '12:00:00Z';

export function mesNormalizado(competencia: string): string {
  return `${competencia.slice(0, TAMANHO_DO_MES)}-${DIA_DO_PRIMEIRO}`;
}

export function inicioDoMesSeguinte(mes: string): string {
  const data = new Date(`${mes}T00:00:00Z`);
  data.setUTCMonth(data.getUTCMonth() + 1);
  return data.toISOString().slice(0, 10);
}

export function rotuloDoMes(mes: string): string {
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${mes}T${MEIO_DIA}`),
  );
}
