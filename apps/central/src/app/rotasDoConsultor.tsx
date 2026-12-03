import type { RouteObject } from 'react-router';
import { CAMINHOS_DA_MAXIMA as C, TelaMais } from '../funcionalidades/casca';
import {
  TelaAcoes,
  TelaAgenda,
  TelaAlertas,
  TelaMeuDia,
  TelaRelatorioDaVisita,
  TelaRoteiro,
  TelaVisita,
} from '../funcionalidades/rotina';
import {
  TelaAgentes,
  TelaAjuda,
  TelaAssistente,
  TelaBusca,
  TelaConhecimento,
  TelaDespesas,
  TelaImplantacao,
  TelaNotificacoes,
  TelaNovoCliente,
  TelaPerfil,
  TelaPrevisaoDeNucleo,
} from '../funcionalidades/consultor';
import { daArea } from './rotasPorPapel.tsx';

export function rotasDoConsultor(): RouteObject[] {
  return [
    ...daArea('rotina', {
      [C.meuDia]: <TelaMeuDia />,
      [C.agenda]: <TelaAgenda />,
      [C.roteiro]: <TelaRoteiro />,
      [`${C.visitas}/:visitaId`]: <TelaVisita />,
      [`${C.visitas}/:visitaId/relatorio`]: <TelaRelatorioDaVisita />,
      [C.alertas]: <TelaAlertas />,
      [C.acoes]: <TelaAcoes />,
      [C.despesas]: <TelaDespesas />,
      [C.conhecimento]: <TelaConhecimento />,
      [C.assistente]: <TelaAssistente />,
      [C.busca]: <TelaBusca />,
      [C.notificacoes]: <TelaNotificacoes />,
      [C.previsaoDeNucleo]: <TelaPrevisaoDeNucleo />,
      [C.novoCliente]: <TelaNovoCliente />,
      [`${C.implantacao}/:fazendaId`]: <TelaImplantacao />,
      [C.ajuda]: <TelaAjuda />,
      [C.perfil]: <TelaPerfil />,
      [C.agentes]: <TelaAgentes />,
      [C.mais]: <TelaMais />,
    }),
  ];
}
