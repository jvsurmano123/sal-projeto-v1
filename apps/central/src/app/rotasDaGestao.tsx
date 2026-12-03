import { Navigate, type RouteObject } from 'react-router';
import type { AreaDaFazenda, AreaDaMaxima } from '@central/dominio';
import type { ReactNode } from 'react';
import {
  CAMINHO_DA_FAZENDA,
  CAMINHO_DOS_PADROES,
  CAMINHOS_DA_MAXIMA as C,
  CabecalhoDaPagina,
  CascaDaFazenda,
  MolduraDaPagina,
  PortaoDaArea,
  PortaoDaFazenda,
  TelaMais,
  TelaMaisDaFazenda,
} from '../funcionalidades/casca';

function TelaEmMontagem({ titulo }: { readonly titulo: string }) {
  return (
    <MolduraDaPagina>
      <CabecalhoDaPagina titulo={titulo}>Esta tela entra no próximo bloco.</CabecalhoDaPagina>
    </MolduraDaPagina>
  );
}

function daArea(area: AreaDaMaxima, rotas: Readonly<Record<string, ReactNode>>): RouteObject[] {
  return Object.entries(rotas).map(([path, tela]) => ({
    path,
    element: <PortaoDaArea area={area}>{tela}</PortaoDaArea>,
  }));
}

function daFazenda(area: AreaDaFazenda, rotas: Readonly<Record<string, ReactNode>>): RouteObject[] {
  return Object.entries(rotas).map(([path, tela]) => ({
    path,
    element: <PortaoDaFazenda area={area}>{tela}</PortaoDaFazenda>,
  }));
}

export function rotasDaMaximaCompleta(): RouteObject[] {
  return [
    ...daArea('rotina', {
      [C.meuDia]: <TelaEmMontagem titulo="Meu dia" />,
      [C.agenda]: <TelaEmMontagem titulo="Agenda" />,
      [C.roteiro]: <TelaEmMontagem titulo="Roteiro da semana" />,
      [`${C.visitas}/:visitaId`]: <TelaEmMontagem titulo="Visita" />,
      [`${C.visitas}/:visitaId/relatorio`]: <TelaEmMontagem titulo="Relatório de visita" />,
      [C.alertas]: <TelaEmMontagem titulo="Alertas" />,
      [C.acoes]: <TelaEmMontagem titulo="Ações" />,
      [C.despesas]: <TelaEmMontagem titulo="Despesas e km" />,
      [C.conhecimento]: <TelaEmMontagem titulo="Conhecimento" />,
      [C.assistente]: <TelaEmMontagem titulo="Assistente" />,
      [C.busca]: <TelaEmMontagem titulo="Busca" />,
      [C.notificacoes]: <TelaEmMontagem titulo="Notificações" />,
      [C.previsaoDeNucleo]: <TelaEmMontagem titulo="Previsão de núcleo" />,
      [C.novoCliente]: <TelaEmMontagem titulo="Novo cliente" />,
      [`${C.implantacao}/:fazendaId`]: <TelaEmMontagem titulo="Implantação" />,
      [C.ajuda]: <TelaEmMontagem titulo="Ajuda" />,
      [C.perfil]: <TelaEmMontagem titulo="Perfil" />,
      [C.agentes]: <TelaEmMontagem titulo="Agentes conectados" />,
      [C.mais]: <TelaMais />,
    }),
    ...daArea('gestao', {
      [C.equipe]: <TelaEmMontagem titulo="Equipe" />,
      [C.carteiraDaRegiao]: <TelaEmMontagem titulo="Carteira da região" />,
      [C.nucleoDaRegiao]: <TelaEmMontagem titulo="Previsão de núcleo da região" />,
      [C.aprovacoes]: <TelaEmMontagem titulo="Aprovações" />,
      [C.contratos]: <TelaEmMontagem titulo="Contratos e renovações" />,
      [C.capacidade]: <TelaEmMontagem titulo="Capacidade e custo" />,
      [C.satisfacao]: <TelaEmMontagem titulo="Satisfação" />,
      [C.distribuir]: <TelaEmMontagem titulo="Distribuir carteira" />,
      [C.relatorio]: <TelaEmMontagem titulo="Relatório gerencial" />,
    }),
    ...daArea('diretoria', {
      [C.margem]: <TelaEmMontagem titulo="Margem por cliente" />,
      [C.custoDeIa]: <TelaEmMontagem titulo="Custo de IA" />,
    }),
    ...daArea('padroes', { [`${CAMINHO_DOS_PADROES}/:padrao`]: <TelaEmMontagem titulo="Padrão" /> }),
  ];
}

export function rotasDaFazenda(): RouteObject[] {
  return [
    { path: CAMINHO_DA_FAZENDA, element: <CascaDaFazenda /> },
    {
      path: `${CAMINHO_DA_FAZENDA}/:fazendaId`,
      element: <CascaDaFazenda />,
      children: [
        { index: true, element: <Navigate replace to="inicio" /> },
        ...daFazenda('painel', {
          inicio: <TelaEmMontagem titulo="Início" />,
          rebanho: <TelaEmMontagem titulo="Rebanho" />,
          pastagem: <TelaEmMontagem titulo="Pastagem" />,
          nutricao: <TelaEmMontagem titulo="Nutrição e suplementos" />,
          'plano-tatico': <TelaEmMontagem titulo="Plano Tático" />,
          estoque: <TelaEmMontagem titulo="Estoque e compras" />,
          entregas: <TelaEmMontagem titulo="Entregas" />,
          acoes: <TelaEmMontagem titulo="Ações" />,
          revisoes: <TelaEmMontagem titulo="Revisões" />,
          documentos: <TelaEmMontagem titulo="Documentos" />,
          'linha-do-tempo': <TelaEmMontagem titulo="Linha do tempo" />,
          distribuicoes: <TelaEmMontagem titulo="Histórico de distribuições" />,
          ajuda: <TelaEmMontagem titulo="Ajuda" />,
          avaliacao: <TelaEmMontagem titulo="Avaliação" />,
          busca: <TelaEmMontagem titulo="Busca" />,
        }),
        ...daFazenda('aprovacoes', { aprovacoes: <TelaEmMontagem titulo="Aprovações" /> }),
        ...daFazenda('equipe', { equipe: <TelaEmMontagem titulo="Equipe e permissões" /> }),
        ...daFazenda('configuracoes', { configuracoes: <TelaEmMontagem titulo="Configurações da fazenda" /> }),
        ...daFazenda('campo', { campo: <Navigate replace to="/campo" /> }),
        { path: 'notificacoes', element: <TelaEmMontagem titulo="Notificações" /> },
        { path: 'perfil', element: <TelaEmMontagem titulo="Perfil" /> },
        { path: 'mais', element: <TelaMaisDaFazenda /> },
      ],
    },
  ];
}
