const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const DIA_EM_MS = 86_400_000;

function partes(instante: string | number, fuso: string) {
  const formato = new Intl.DateTimeFormat('sv-SE', {
    timeZone: fuso,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const texto = formato.format(new Date(instante));
  return { dia: texto.slice(0, 10), hora: texto.slice(11, 16) };
}

export function diaNoFuso(instante: string | number, fuso: string): string {
  return partes(instante, fuso).dia;
}

export function horaNoFuso(instante: string | number, fuso: string): string {
  return partes(instante, fuso).hora;
}

export function diaCurto(diaIso: string): string {
  return `${diaIso.slice(8, 10)}/${diaIso.slice(5, 7)}`;
}

export function diaCompleto(diaIso: string): string {
  return `${diaCurto(diaIso)}/${diaIso.slice(0, 4)}`;
}

export function diaDaSemana(diaIso: string): string {
  return SEMANA[new Date(`${diaIso}T12:00:00Z`).getUTCDay()] ?? '';
}

export function diaComSemana(diaIso: string): string {
  return `${diaCurto(diaIso)} · ${diaDaSemana(diaIso)}`;
}

export function somarDias(diaIso: string, dias: number): string {
  return new Date(Date.parse(`${diaIso}T12:00:00Z`) + dias * DIA_EM_MS).toISOString().slice(0, 10);
}

export function diasEntre(inicio: string, fim: string): number {
  return Math.round((Date.parse(`${fim}T12:00:00Z`) - Date.parse(`${inicio}T12:00:00Z`)) / DIA_EM_MS);
}
