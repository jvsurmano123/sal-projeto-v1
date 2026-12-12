import { exemplosDoAcessoIndisponiveis } from './acesso.ts';
import { exemplosDoConsultorIndisponiveis } from './consultor.ts';
import { linksDaEntregaIndisponiveis, relatorioDaVisitaIndisponivel } from './entrega.ts';
import { exemplosDaFazendaIndisponiveis } from './fazendaDoDono.ts';
import { exemplosDaGestaoIndisponiveis } from './gestao.ts';
import { exemplosDosPadroesIndisponiveis } from './padroes.ts';
import { padroesDeTabelaIndisponiveis } from './padroesDeTabela.ts';
import { paginaDoClienteIndisponivel } from './paginaDoCliente.ts';

export {
  exemplosDaFazendaIndisponiveis,
  exemplosDaGestaoIndisponiveis,
  exemplosDoAcessoIndisponiveis,
  exemplosDoConsultorIndisponiveis,
  exemplosDosPadroesIndisponiveis,
  linksDaEntregaIndisponiveis,
  padroesDeTabelaIndisponiveis,
  paginaDoClienteIndisponivel,
  relatorioDaVisitaIndisponivel,
};

export const exemplosIndisponiveis = {
  acesso: exemplosDoAcessoIndisponiveis,
  consultor: exemplosDoConsultorIndisponiveis,
  fazenda: exemplosDaFazendaIndisponiveis,
  gestao: exemplosDaGestaoIndisponiveis,
  padroes: exemplosDosPadroesIndisponiveis,
};
