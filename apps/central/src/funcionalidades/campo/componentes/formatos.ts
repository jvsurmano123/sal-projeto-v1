const DIAS_DA_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

export function diaCurto(dia: string): string {
  const [, mes = '', data = ''] = dia.split('-');
  const semana = DIAS_DA_SEMANA[new Date(`${dia}T12:00:00Z`).getUTCDay()] ?? '';
  return `${semana}, ${data}/${mes}`;
}

export function numero(valor: number, casas = 0): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export const PERFIL_POR_EXTENSO: Readonly<Record<string, string>> = {
  admin: 'admin',
  gerente: 'gerente',
  capataz: 'capataz',
  vaqueiro: 'vaqueiro',
  suplementador: 'suplementador',
  leitura: 'só leitura',
};
