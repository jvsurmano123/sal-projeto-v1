import { exemplosDoAcessoIndisponiveis } from './acesso.ts';
import { exemplosDoConsultorIndisponiveis } from './consultor.ts';
import { linksDaEntregaIndisponiveis, relatorioDaVisitaIndisponivel } from './entrega.ts';
import { exemplosDaFazendaIndisponiveis } from './fazendaDoDono.ts';
import { exemplosDaGestaoIndisponiveis } from './gestao.ts';
import { exemplosDosPadroesIndisponiveis } from './padroes.ts';
import { paginaDoClienteIndisponivel } from './paginaDoCliente.ts';
import { reportarProblemaIndisponivel } from './reportarProblema.ts';
import { sociosDoClienteIndisponiveis } from './socios.ts';
import { suporteIndisponivel } from './suporte.ts';

export {
  exemplosDaFazendaIndisponiveis,
  exemplosDaGestaoIndisponiveis,
  exemplosDoAcessoIndisponiveis,
  exemplosDoConsultorIndisponiveis,
  exemplosDosPadroesIndisponiveis,
  linksDaEntregaIndisponiveis,
  paginaDoClienteIndisponivel,
  relatorioDaVisitaIndisponivel,
  reportarProblemaIndisponivel,
  sociosDoClienteIndisponiveis,
  suporteIndisponivel,
};

export const exemplosIndisponiveis = {
  acesso: exemplosDoAcessoIndisponiveis,
  consultor: exemplosDoConsultorIndisponiveis,
  fazenda: exemplosDaFazendaIndisponiveis,
  gestao: exemplosDaGestaoIndisponiveis,
  padroes: exemplosDosPadroesIndisponiveis,
};
export { ajudaIndisponivel, padroesDeTabelaIndisponiveis } from './padroes.ts';
