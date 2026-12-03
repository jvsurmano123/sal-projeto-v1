import { criarFuso, paraDiaDaFazenda, paraInstante, type Instante } from '../compartilhado/datas.ts';
import { ErroInterno } from '../compartilhado/erroInterno.ts';

export function diaNaFazenda(instante: Instante, fuso: string): string {
  const criado = criarFuso(fuso);
  if (!criado.ok) throw new ErroInterno(`fuso inválido na fazenda: ${fuso}`);
  return paraDiaDaFazenda(instante, criado.valor);
}

export function hojeDoLancamento(registradoEm: string, agora: Instante, fuso: string): string {
  const registrado = paraInstante(Date.parse(registradoEm));
  return diaNaFazenda(registrado < agora ? registrado : agora, fuso);
}
