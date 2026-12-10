import { Navigate, type RouteObject } from 'react-router';
import { CAMINHO_DA_FAZENDA, CascaDaFazenda, MolduraDaPagina, TelaMaisDaFazenda } from '../funcionalidades/casca';
import { Indisponivel } from '../funcionalidades/comum';
import type { EstadoDaFlag } from './flags';
import { daFazenda } from './rotasPorPapel.tsx';
import { telaSobDemanda } from './telasSobDemanda.ts';

const FAZENDA = '/src/funcionalidades/fazenda-do-dono/index.ts';
const ROTINA = '/src/funcionalidades/rotina/index.ts';
const ADMINISTRACAO = '/src/funcionalidades/administracao/index.ts';

function rotasDoPbc(): RouteObject[] {
  return [
    { path: 'inicio', ...telaSobDemanda(FAZENDA, 'TelaInicio') },
    { path: 'entregas', ...telaSobDemanda(FAZENDA, 'TelaEntregas') },
    { path: 'documentos', ...telaSobDemanda(FAZENDA, 'TelaDocumentos') },
    { path: 'nutricao', ...telaSobDemanda(FAZENDA, 'TelaNutricao') },
    { path: 'plano-tatico', ...telaSobDemanda(FAZENDA, 'TelaPlanoTatico') },
    { path: 'distribuicoes', ...telaSobDemanda(FAZENDA, 'TelaDistribuicoes') },
  ];
}

function rotasDoPainel(): RouteObject[] {
  return [
    { path: 'rebanho', ...telaSobDemanda(FAZENDA, 'TelaRebanho') },
    { path: 'pastagem', ...telaSobDemanda(FAZENDA, 'TelaPastagem') },
    { path: 'estoque', ...telaSobDemanda(FAZENDA, 'TelaEstoque') },
    { path: 'acoes', ...telaSobDemanda(ROTINA, 'TelaAcoesDaFazenda') },
    { path: 'revisoes', ...telaSobDemanda(FAZENDA, 'TelaRevisoes') },
    { path: 'linha-do-tempo', ...telaSobDemanda(FAZENDA, 'TelaLinhaDoTempo') },
    { path: 'ajuda', ...telaSobDemanda(FAZENDA, 'TelaAjuda') },
    { path: 'avaliacao', ...telaSobDemanda(FAZENDA, 'TelaAvaliacao') },
    { path: 'busca', ...telaSobDemanda(FAZENDA, 'TelaBusca') },
  ];
}

function CampoSemBloco() {
  return (
    <MolduraDaPagina>
      <Indisponivel motivo="O bloco do campo no celular está desligado nesta versão. Use o app atual para lançar no campo." />
    </MolduraDaPagina>
  );
}

function rotasDaCascaDaFazenda(blocoCampo: EstadoDaFlag): RouteObject[] {
  return [
    { path: CAMINHO_DA_FAZENDA, element: <CascaDaFazenda /> },
    {
      path: `${CAMINHO_DA_FAZENDA}/:fazendaId`,
      element: <CascaDaFazenda />,
      children: [
        { index: true, element: <Navigate replace to="inicio" /> },
        daFazenda('pbc', rotasDoPbc()),
        daFazenda('valores', [{ path: 'despesas', ...telaSobDemanda(FAZENDA, 'TelaDespesasDaFazenda') }]),
        daFazenda('painel', rotasDoPainel()),
        daFazenda('aprovacoes', [{ path: 'aprovacoes', ...telaSobDemanda(ADMINISTRACAO, 'TelaAprovacoesDaFazenda') }]),
        daFazenda('equipe', [{ path: 'equipe', ...telaSobDemanda(ADMINISTRACAO, 'TelaEquipeDaFazenda') }]),
        daFazenda('configuracoes', [{ path: 'configuracoes', ...telaSobDemanda(FAZENDA, 'TelaConfiguracoes') }]),
        daFazenda('campo', [
          {
            path: 'campo',
            element: blocoCampo === 'ligada' ? <Navigate replace to="/campo" /> : <CampoSemBloco />,
          },
        ]),
        { path: 'notificacoes', ...telaSobDemanda(FAZENDA, 'TelaNotificacoes') },
        { path: 'perfil', ...telaSobDemanda(FAZENDA, 'TelaPerfil') },
        { path: 'mais', element: <TelaMaisDaFazenda /> },
      ],
    },
  ];
}

export function rotasDaFazenda(blocoCampo: EstadoDaFlag): RouteObject[] {
  return rotasDaCascaDaFazenda(blocoCampo);
}
