const PERCENTUAL = 100;

export function numero(valor: number, casas = 0): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

const MEIO_DECIMO = 0.05;

export function percentual(fracao: number): string {
  const valor = fracao * PERCENTUAL;
  return `${numero(valor, Math.abs(valor - Math.round(valor)) < MEIO_DECIMO ? 0 : 1)}%`;
}

export function comSinal(valor: number): string {
  const arredondado = Math.round(valor);
  if (arredondado > 0) return `+${numero(arredondado)}`;
  if (arredondado < 0) return `−${numero(-arredondado)}`;
  return '0';
}

export function diaEMes(dia: string): string {
  const [, mes = '', diaDoMes = ''] = dia.split('-');
  return `${diaDoMes}/${mes}`;
}

export function dataCompleta(dia: string): string {
  const [ano = '', mes = '', diaDoMes = ''] = dia.split('-');
  return `${diaDoMes}/${mes}/${ano}`;
}

export function lerNumero(texto: string): number {
  const limpo = texto.trim().replaceAll('.', '').replace(',', '.');
  return limpo === '' ? Number.NaN : Number(limpo);
}

export function plural(quantidade: number, singular: string, varios: string): string {
  return `${numero(quantidade)} ${quantidade === 1 ? singular : varios}`;
}
