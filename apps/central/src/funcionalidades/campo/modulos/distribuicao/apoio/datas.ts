function partes(dia: string): { readonly ano: string; readonly mes: string; readonly data: string } {
  const [ano = '', mes = '', data = ''] = dia.split('-');
  return { ano, mes, data };
}

export function diaEMes(dia: string): string {
  const { mes, data } = partes(dia);
  return `${data}/${mes}`;
}

export function diaComSemana(dia: string): string {
  const { ano, mes, data } = partes(dia);
  const semana = new Date(`${dia}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'UTC' });
  return `${data}/${mes}/${ano} · ${semana.replace('.', '')}`;
}

export function horaNaFazenda(instante: string, fuso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: fuso,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(instante));
}
