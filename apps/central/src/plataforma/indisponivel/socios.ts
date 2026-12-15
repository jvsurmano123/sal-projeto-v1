import { falha } from '@central/dominio';
import type { LigacaoDosSocios } from '../../funcionalidades/cliente-cadastro/portas.ts';

const INDISPONIVEL = { codigo: 'indisponivel' } as const;

export const sociosDoClienteIndisponiveis: LigacaoDosSocios = {
  ler: () => Promise.resolve(falha(INDISPONIVEL)),
  ligar: () => Promise.resolve(falha(INDISPONIVEL)),
};
