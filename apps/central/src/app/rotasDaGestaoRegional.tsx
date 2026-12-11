import type { RouteObject } from 'react-router';
import { CAMINHOS_DA_MAXIMA as C } from '../funcionalidades/casca';
import { daArea } from './rotasPorPapel.tsx';
import { telaSobDemanda } from './telasSobDemanda.ts';

const GESTAO = '/src/funcionalidades/gestao-regional/index.ts';
const ADMINISTRACAO = '/src/funcionalidades/administracao/index.ts';

function rotasDaGestao(): RouteObject[] {
  return [
    { path: C.equipe, ...telaSobDemanda(GESTAO, 'TelaEquipe') },
    { path: C.pessoasDaEquipe, ...telaSobDemanda(GESTAO, 'TelaPessoasDaEquipe') },
    { path: C.carteiraDaRegiao, ...telaSobDemanda(GESTAO, 'TelaCarteiraDaRegiao') },
    { path: C.nucleoDaRegiao, ...telaSobDemanda(GESTAO, 'TelaNucleoDaRegiao') },
    { path: C.aprovacoes, ...telaSobDemanda(GESTAO, 'TelaAprovacoes') },
    { path: C.contratos, ...telaSobDemanda(ADMINISTRACAO, 'TelaContratos') },
    { path: C.capacidade, ...telaSobDemanda(GESTAO, 'TelaCapacidade') },
    { path: C.satisfacao, ...telaSobDemanda(GESTAO, 'TelaSatisfacao') },
    { path: C.distribuir, ...telaSobDemanda(GESTAO, 'TelaDistribuirCarteira') },
    { path: C.relatorio, ...telaSobDemanda(GESTAO, 'TelaRelatorioGerencial') },
  ];
}

function rotasDaDiretoria(): RouteObject[] {
  return [
    { path: C.margem, ...telaSobDemanda(GESTAO, 'TelaMargem') },
    { path: C.custoDeIa, ...telaSobDemanda(GESTAO, 'TelaCustoDeIa') },
  ];
}

export function rotasDaGestaoRegional(): RouteObject[] {
  return [daArea('gestao', rotasDaGestao()), daArea('diretoria', rotasDaDiretoria())];
}
