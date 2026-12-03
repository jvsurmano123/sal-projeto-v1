const MS_POR_DIA = 86_400_000;
const DIAS_DA_SEMANA = 7;
const NOMES = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

export function somarDias(dia: string, dias: number): string {
  return new Date(Date.parse(dia) + dias * MS_POR_DIA).toISOString().slice(0, 10);
}

export function nomeDoDia(dia: string): string {
  return NOMES[new Date(Date.parse(dia)).getUTCDay()] ?? '';
}

export function diasDaSemanaDe(dia: string): ReadonlyArray<string> {
  const desdeASegunda = (new Date(Date.parse(dia)).getUTCDay() + DIAS_DA_SEMANA - 1) % DIAS_DA_SEMANA;
  const segunda = somarDias(dia, -desdeASegunda);
  return Array.from({ length: DIAS_DA_SEMANA }, (_, posicao) => somarDias(segunda, posicao));
}

export function diasEntre(inicio: string, fim: string): number {
  return Math.round((Date.parse(fim) - Date.parse(inicio)) / MS_POR_DIA);
}

export function diaEHora(instante: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Cuiaba',
  }).format(new Date(instante));
}
