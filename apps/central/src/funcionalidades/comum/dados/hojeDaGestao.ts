import { criarDiaDaFazenda, ErroInterno, type DiaDaFazenda } from '@central/dominio';

export function diaDaGestao(hoje: string): DiaDaFazenda {
  const dia = criarDiaDaFazenda(hoje);
  if (!dia.ok) throw new ErroInterno(`o dia da gestão veio fora do calendário: ${hoje}`);
  return dia.valor;
}
