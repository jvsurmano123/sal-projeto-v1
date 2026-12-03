import { ErroInterno } from '@central/dominio';

export function recusarEscrita(): Promise<never> {
  return Promise.reject(new ErroInterno('o navegador só lê: toda escrita passa por Edge Function'));
}
