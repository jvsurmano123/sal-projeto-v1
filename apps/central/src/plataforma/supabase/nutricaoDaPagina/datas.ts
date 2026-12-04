export function formatarDia(iso: string): string {
  const partes = iso.slice(0, 10).split('-');
  return partes.length === 3 ? `${partes[2] ?? ''}/${partes[1] ?? ''}` : iso;
}

export function formatarData(iso: string): string {
  return `${formatarDia(iso)}/${iso.slice(0, 4)}`;
}

export function diasNoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

export function inicioDoMes(ano: number, mes: number): string {
  return `${String(ano)}-${String(mes).padStart(2, '0')}-01`;
}

export function fimDoMes(ano: number, mes: number): string {
  return `${String(ano)}-${String(mes).padStart(2, '0')}-${String(diasNoMes(ano, mes)).padStart(2, '0')}`;
}

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

export function nomeDoMes(mes: number): string {
  return MESES[mes - 1] ?? '';
}
