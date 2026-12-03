const DIAS_DA_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

export function diaPorExtenso(dia: string, hoje: string): string {
  const [ano = '', mes = '', data = ''] = dia.split('-');
  const semana = DIAS_DA_SEMANA[new Date(`${dia}T12:00:00Z`).getUTCDay()] ?? '';
  const texto = `${data}/${mes}/${ano} · ${semana}`;
  return dia === hoje ? `${texto} (hoje)` : texto;
}

export function diaEMes(dia: string): string {
  const [, mes = '', data = ''] = dia.split('-');
  return `${data}/${mes}`;
}

export function diaCompleto(dia: string): string {
  const [ano = '', mes = '', data = ''] = dia.split('-');
  return `${data}/${mes}/${ano}`;
}
