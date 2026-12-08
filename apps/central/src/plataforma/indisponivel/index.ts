import { exemplosDoAcessoIndisponiveis } from './acesso.ts';
import { comandosDoConsultorIndisponiveis, exemplosDoConsultorIndisponiveis } from './consultor.ts';
import { exemplosDaFazendaIndisponiveis } from './fazendaDoDono.ts';
import { exemplosDaGestaoIndisponiveis } from './gestao.ts';
import { exemplosDosPadroesIndisponiveis } from './padroes.ts';
import { paginaDoClienteIndisponivel } from './paginaDoCliente.ts';

export {
  comandosDoConsultorIndisponiveis,
  exemplosDaFazendaIndisponiveis,
  exemplosDaGestaoIndisponiveis,
  exemplosDoAcessoIndisponiveis,
  exemplosDoConsultorIndisponiveis,
  exemplosDosPadroesIndisponiveis,
  paginaDoClienteIndisponivel,
};

export const exemplosIndisponiveis = {
  acesso: exemplosDoAcessoIndisponiveis,
  consultor: exemplosDoConsultorIndisponiveis,
  fazenda: exemplosDaFazendaIndisponiveis,
  gestao: exemplosDaGestaoIndisponiveis,
  padroes: exemplosDosPadroesIndisponiveis,
};
