import { falha } from '@central/dominio';
import type { LeitorDaAjuda } from '../../funcionalidades/ajuda-da-tela/portas.ts';
import type { PadroesDeTabelaNaCentral } from '../../funcionalidades/padroes-maxima/portas.ts';

export const padroesDeTabelaIndisponiveis: PadroesDeTabelaNaCentral = {
  lerResumo: () => Promise.resolve(falha({ codigo: 'indisponivel' })),
  lerConteudo: () => Promise.resolve(falha({ codigo: 'indisponivel' })),
  publicar: () => Promise.resolve(falha({ codigo: 'indisponivel' })),
};

export const ajudaIndisponivel: LeitorDaAjuda = {
  lerPopsPublicados: () =>
    Promise.resolve(falha({ codigo: 'indisponivel', motivo: 'O passo a passo ainda não vem do banco nesta versão.' })),
};
