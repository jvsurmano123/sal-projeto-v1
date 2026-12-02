import { rgb, type RGB } from 'pdf-lib';

export const TOKENS_DA_ENTREGA = {
  '--background': '#fafaf5',
  '--foreground': '#2b1f14',
  '--card': '#ffffff',
  '--secondary': '#f0ede6',
  '--muted-foreground': '#6b5e4f',
  '--primary': '#4a7c3f',
  '--accent': '#c4943a',
  '--border': '#d4cec2',
  '--status-ok': '#3d6b35',
  '--status-warning': '#8a5a00',
  '--status-danger': '#a83a2a',
} as const;

export type TokenDaEntrega = keyof typeof TOKENS_DA_ENTREGA;

const CANAL_MAXIMO = 255;
const BASE_HEXADECIMAL = 16;
const CANAIS = [1, 3, 5];
const DIGITOS_POR_CANAL = 2;

export function corDoToken(token: TokenDaEntrega): RGB {
  const hex = TOKENS_DA_ENTREGA[token];
  const [vermelho = 0, verde = 0, azul = 0] = CANAIS.map(
    (inicio) => parseInt(hex.slice(inicio, inicio + DIGITOS_POR_CANAL), BASE_HEXADECIMAL) / CANAL_MAXIMO,
  );
  return rgb(vermelho, verde, azul);
}
