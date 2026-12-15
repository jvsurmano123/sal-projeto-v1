import { exemplosDoConsultorIndisponiveis } from './consultor.ts';
import { linksDaEntregaIndisponiveis, relatorioDaVisitaIndisponivel } from './entrega.ts';
import { exemplosDaFazendaIndisponiveis } from './fazendaDoDono.ts';
import { exemplosDaGestaoIndisponiveis } from './gestao.ts';
import { paginaDoClienteIndisponivel } from './paginaDoCliente.ts';
import { reportarProblemaIndisponivel } from './reportarProblema.ts';
import { sociosDoClienteIndisponiveis } from './socios.ts';
import { suporteIndisponivel } from './suporte.ts';

export {
  exemplosDaFazendaIndisponiveis,
  exemplosDaGestaoIndisponiveis,
  exemplosDoConsultorIndisponiveis,
  linksDaEntregaIndisponiveis,
  paginaDoClienteIndisponivel,
  relatorioDaVisitaIndisponivel,
  reportarProblemaIndisponivel,
  sociosDoClienteIndisponiveis,
  suporteIndisponivel,
};

export const exemplosIndisponiveis = {
  consultor: exemplosDoConsultorIndisponiveis,
  fazenda: exemplosDaFazendaIndisponiveis,
  gestao: exemplosDaGestaoIndisponiveis,
};
export { ajudaIndisponivel, padroesDeTabelaIndisponiveis } from './padroes.ts';
