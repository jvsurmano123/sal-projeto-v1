import type { RouteObject } from 'react-router';
import { CAMINHOS_DA_MAXIMA as C } from '../funcionalidades/casca';
import { daArea } from './rotasPorPapel.tsx';
import { telaSobDemanda } from './telasSobDemanda.ts';

const ROTINA = '/src/funcionalidades/rotina/index.ts';
const CONSULTOR = '/src/funcionalidades/consultor/index.ts';

function rotasDaRotinaDoConsultor(): RouteObject[] {
  return [
    { path: C.meuDia, ...telaSobDemanda(ROTINA, 'TelaMeuDia') },
    { path: C.agenda, ...telaSobDemanda(ROTINA, 'TelaAgenda') },
    { path: C.roteiro, ...telaSobDemanda(ROTINA, 'TelaRoteiro') },
    { path: `${C.visitas}/:visitaId`, ...telaSobDemanda(ROTINA, 'TelaVisita') },
    { path: `${C.visitas}/:visitaId/relatorio`, ...telaSobDemanda(ROTINA, 'TelaRelatorioDaVisita') },
    { path: C.alertas, ...telaSobDemanda(ROTINA, 'TelaAlertas') },
    { path: C.acoes, ...telaSobDemanda(ROTINA, 'TelaAcoes') },
    { path: C.despesas, ...telaSobDemanda(CONSULTOR, 'TelaDespesas') },
    { path: C.conhecimento, ...telaSobDemanda(CONSULTOR, 'TelaConhecimento') },
    { path: C.assistente, ...telaSobDemanda(CONSULTOR, 'TelaAssistente') },
    { path: C.busca, ...telaSobDemanda(CONSULTOR, 'TelaBusca') },
    { path: C.notificacoes, ...telaSobDemanda(CONSULTOR, 'TelaNotificacoes') },
    { path: C.previsaoDeNucleo, ...telaSobDemanda(CONSULTOR, 'TelaPrevisaoDeNucleo') },
    { path: C.novoCliente, ...telaSobDemanda(CONSULTOR, 'TelaNovoCliente') },
    { path: `${C.implantacao}/:fazendaId`, ...telaSobDemanda(CONSULTOR, 'TelaImplantacao') },
    { path: C.ajuda, ...telaSobDemanda(CONSULTOR, 'TelaAjuda') },
    { path: C.perfil, ...telaSobDemanda(CONSULTOR, 'TelaPerfil') },
    { path: C.agentes, ...telaSobDemanda(CONSULTOR, 'TelaAgentes') },
    { path: C.mais, ...telaSobDemanda('/src/funcionalidades/casca/telas/TelaMais.tsx', 'TelaMais') },
  ];
}

export function rotasDoConsultor(): RouteObject[] {
  return [daArea('rotina', rotasDaRotinaDoConsultor())];
}
