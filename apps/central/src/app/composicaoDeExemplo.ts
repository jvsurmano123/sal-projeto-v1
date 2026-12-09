import type { LeitorDaCarteira, LeitorDePapeisNaEquipeMaxima } from '@central/aplicacao';
import type { ConsultorReal } from './composicaoDoConsultor.ts';
import { criarLeitorDoUsuarioPelaCarteira } from '../plataforma/memoria/leitorDoUsuarioPelaCarteira.ts';
import { criarPadroesDaFazendaExemplo } from '../plataforma/memoria/padroesDaFazendaExemplo.ts';
import { comandosDoConsultorDeExemplo, exemplosDaCentral } from '../plataforma/memoria/exemplos/index.ts';

export { paginaDoClienteDeExemplo } from '../plataforma/exemplo';
export { exemplosDaCentral } from '../plataforma/memoria/exemplos/index.ts';

export const consultorDeExemplo: ConsultorReal = {
  leitores: exemplosDaCentral.consultor,
  comandos: comandosDoConsultorDeExemplo,
};

export type PadroesEmMemoria = ReturnType<typeof criarPadroesDaFazendaExemplo>;

export function criarPadroesEmMemoria(): PadroesEmMemoria {
  return criarPadroesDaFazendaExemplo();
}

export function ligarPadroesEmMemoria(
  papeis: LeitorDePapeisNaEquipeMaxima,
  carteira: LeitorDaCarteira,
  padroes: PadroesEmMemoria = criarPadroesEmMemoria(),
) {
  return { usuarios: criarLeitorDoUsuarioPelaCarteira({ papeis, carteira }), ...padroes };
}
export { ESTRUTURA_DE_EXEMPLO } from '../plataforma/exemplo/cadastro/estrutura.ts';
