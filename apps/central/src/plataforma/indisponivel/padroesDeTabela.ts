import { falha } from '@central/dominio';
import type { PadroesDeTabelaNaCentral } from '../../funcionalidades/padroes-maxima/portas.ts';

export const padroesDeTabelaIndisponiveis: PadroesDeTabelaNaCentral = {
  lerResumo: () => Promise.resolve(falha({ codigo: 'indisponivel' })),
  lerConteudo: () => Promise.resolve(falha({ codigo: 'indisponivel' })),
  publicar: () => Promise.resolve(falha({ codigo: 'indisponivel' })),
};
