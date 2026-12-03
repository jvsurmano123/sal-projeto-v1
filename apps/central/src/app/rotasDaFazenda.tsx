import { Navigate, type RouteObject } from 'react-router';
import { TelaAprovacoesDaFazenda, TelaEquipeDaFazenda } from '../funcionalidades/administracao';
import { CAMINHO_DA_FAZENDA, CascaDaFazenda, TelaMaisDaFazenda } from '../funcionalidades/casca';
import { TelaAcoesDaFazenda } from '../funcionalidades/rotina';
import {
  TelaAjuda,
  TelaAvaliacao,
  TelaBusca,
  TelaConfiguracoes,
  TelaDistribuicoes,
  TelaDocumentos,
  TelaEntregas,
  TelaEstoque,
  TelaInicio,
  TelaLinhaDoTempo,
  TelaNotificacoes,
  TelaNutricao,
  TelaPastagem,
  TelaPerfil,
  TelaPlanoTatico,
  TelaRebanho,
  TelaRevisoes,
} from '../funcionalidades/fazenda-do-dono';
import { daFazenda } from './rotasPorPapel.tsx';

export function rotasDaFazenda(): RouteObject[] {
  return [
    { path: CAMINHO_DA_FAZENDA, element: <CascaDaFazenda /> },
    {
      path: `${CAMINHO_DA_FAZENDA}/:fazendaId`,
      element: <CascaDaFazenda />,
      children: [
        { index: true, element: <Navigate replace to="inicio" /> },
        ...daFazenda('painel', {
          inicio: <TelaInicio />,
          rebanho: <TelaRebanho />,
          pastagem: <TelaPastagem />,
          nutricao: <TelaNutricao />,
          'plano-tatico': <TelaPlanoTatico />,
          estoque: <TelaEstoque />,
          entregas: <TelaEntregas />,
          acoes: <TelaAcoesDaFazenda />,
          revisoes: <TelaRevisoes />,
          documentos: <TelaDocumentos />,
          'linha-do-tempo': <TelaLinhaDoTempo />,
          distribuicoes: <TelaDistribuicoes />,
          ajuda: <TelaAjuda />,
          avaliacao: <TelaAvaliacao />,
          busca: <TelaBusca />,
        }),
        ...daFazenda('aprovacoes', { aprovacoes: <TelaAprovacoesDaFazenda /> }),
        ...daFazenda('equipe', { equipe: <TelaEquipeDaFazenda /> }),
        ...daFazenda('configuracoes', { configuracoes: <TelaConfiguracoes /> }),
        ...daFazenda('campo', { campo: <Navigate replace to="/campo" /> }),
        { path: 'notificacoes', element: <TelaNotificacoes /> },
        { path: 'perfil', element: <TelaPerfil /> },
        { path: 'mais', element: <TelaMaisDaFazenda /> },
      ],
    },
  ];
}
