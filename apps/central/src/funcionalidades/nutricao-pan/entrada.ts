import { CONSUMO_MAXIMO_DO_PAN, CONSUMO_MINIMO_DO_PAN, type CategoriaAnimal } from '@central/dominio';

export type LinhaDaGrade = 'cabecas' | 'plano';

export type PosicaoNaGrade = {
  readonly categoria: CategoriaAnimal;
  readonly mes: number;
};

export type AlvoDaGrade = PosicaoNaGrade & { readonly linha: LinhaDaGrade };

export type CelulaInvalida = { readonly texto: string; readonly motivo: string };

export const TEXTO_SEM_SUPLEMENTACAO = 'sem supl.';

export function chaveDoAlvo({ linha, categoria, mes }: AlvoDaGrade): string {
  return `${linha}:${categoria}:${String(mes)}`;
}

export function lerNumeroDigitado(texto: string): number | undefined {
  const limpo = texto.trim().replaceAll('.', '').replace(',', '.');
  if (limpo === '' || !/^-?\d+(\.\d+)?$/.test(limpo)) return undefined;
  return Number(limpo);
}

export function ehSemSuplementacao(texto: string): boolean {
  const normalizado = texto.trim().toLowerCase();
  return normalizado === TEXTO_SEM_SUPLEMENTACAO || normalizado === 'sem suplementação' || normalizado === 'sem';
}

export function motivoDoConsumoInvalido(valor: number | undefined): string {
  if (valor === undefined) return 'número';
  if (!Number.isInteger(valor)) return 'só inteiro';
  if (valor < CONSUMO_MINIMO_DO_PAN) return 'min. 1 g';
  if (valor > CONSUMO_MAXIMO_DO_PAN) return 'máx. 5.000 g';
  return 'inválido';
}

export function explicarConsumoInvalido(texto: string, motivo: string): string {
  if (motivo === 'min. 1 g') return `“${texto}” não vale. Para não dar nada, escolha “sem suplementação”.`;
  if (motivo === 'máx. 5.000 g') return `“${texto}” passa de 5.000 g/cab/dia. Confira se não sobrou um zero.`;
  if (motivo === 'escolha o suplemento') return `“${texto}” precisa de um suplemento. Escolha no painel da célula.`;
  return `“${texto}” não vale. Use um número inteiro de 1 a 5.000 g/cab/dia.`;
}

export function lerTabelaColada(texto: string): ReadonlyArray<ReadonlyArray<string>> {
  return texto
    .replace(/\r/g, '')
    .replace(/\n$/, '')
    .split('\n')
    .map((linha) => linha.split('\t'));
}
