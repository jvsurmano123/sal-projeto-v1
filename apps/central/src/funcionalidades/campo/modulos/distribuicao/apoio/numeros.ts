import { DIAS_DE_HISTORICO_NO_APARELHO } from '@central/dominio';

export function lerQuantidade(texto: string): number | null {
  const limpo = texto.trim().replace(',', '.');
  if (limpo === '') return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) ? valor : null;
}

export function diaAnterior(dia: string): string {
  return diasAntes(dia, 1);
}

export function diasAntes(dia: string, dias: number): string {
  const data = new Date(`${dia}T12:00:00Z`);
  data.setUTCDate(data.getUTCDate() - dias);
  return data.toISOString().slice(0, 10);
}

export function foraDaJanelaDoCampo(dia: string, hoje: string): boolean {
  return dia !== '' && dia < diasAntes(hoje, DIAS_DE_HISTORICO_NO_APARELHO);
}

export function sacosPorExtenso(sacos: number): string {
  return `${sacos.toLocaleString('pt-BR')} ${sacos === 1 ? 'saco' : 'sacos'}`;
}

export function diferencaDeSacos(sacos: number, instrucao: number): string {
  if (sacos === instrucao) return 'Igual à instrução.';
  const sentido = sacos < instrucao ? 'a menos' : 'a mais';
  return `${String(Math.abs(sacos - instrucao))} ${sentido} que a instrução. Não precisa explicar: a diferença aparece no fechamento.`;
}
