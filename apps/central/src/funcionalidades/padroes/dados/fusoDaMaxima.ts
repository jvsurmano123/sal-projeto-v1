import { criarFuso, ErroInterno } from '@central/dominio';

const FUSO_DA_MAXIMA = 'America/Cuiaba';

export function fusoDaMaxima() {
  const fuso = criarFuso(FUSO_DA_MAXIMA);
  if (!fuso.ok) throw new ErroInterno(`fuso da Máxima inválido: ${FUSO_DA_MAXIMA}`);
  return fuso.valor;
}
