import { Navigate, type RouteObject } from 'react-router';
import { PortaoDeAcesso, TelaEntrar, CAMINHO_DE_ENTRAR } from '../funcionalidades/acesso';
import {
  ABA_INICIAL,
  ContadorDaCarteira,
  PaginaDaFazenda,
  ProvedorDaCarteira,
  TelaCarteira,
} from '../funcionalidades/carteira';
import {
  CAMINHO_DA_CARTEIRA,
  CAMINHO_DAS_FAZENDAS,
  CAMINHO_DAS_FORRAGEIRAS,
  CAMINHO_DOS_PADROES,
  CAMINHO_DOS_PARAMETROS_DE_MANEJO,
  CascaDoPc,
} from '../funcionalidades/casca';
import { TelaLotacao } from '../funcionalidades/lotacao/index.ts';
import { TelaEntregaDoPan, TelaPan } from '../funcionalidades/nutricao-pan/index.ts';
import { TelaAjustesLocais, TelaForrageiras, TelaPadroes, TelaParametrosDeManejo } from '../funcionalidades/padroes';
import { TelaPlanejamentoForrageiro } from '../funcionalidades/planejamento/index.ts';
import { DOCUMENTOS_ENTREGAVEIS, TelaEntregarDocumento, TRECHO_DA_ENTREGA } from '../funcionalidades/entrega';
import { TelaPasto, TelaPastos } from '../funcionalidades/pastos';
import { CAMINHO_DA_REVISAO, TelaRevisaoDaImportacao } from '../funcionalidades/revisao-da-importacao';
import type { Flags } from './flags';
import { ROTAS_DO_CLIENTE } from './rotasDoCliente.tsx';
import { Inicio, InicioDoCampo, PaginaNaoEncontrada } from './paginas';

export type ConfiguracaoDasRotas = {
  readonly flags: Flags;
  readonly enderecoDoAppAtual: string;
};

function rotasDoCampo(flags: Flags): RouteObject[] {
  return flags.blocoCampo === 'ligada' ? [{ path: '/campo', element: <InicioDoCampo /> }] : [];
}

function rotasDoNucleo(): RouteObject[] {
  return [
    { path: '/', element: <Navigate replace to={CAMINHO_DA_CARTEIRA} /> },
    {
      element: (
        <ProvedorDaCarteira>
          <CascaDoPc contadorDaCarteira={<ContadorDaCarteira />} />
        </ProvedorDaCarteira>
      ),
      children: [
        { path: CAMINHO_DA_CARTEIRA, element: <TelaCarteira /> },
        {
          path: `${CAMINHO_DAS_FAZENDAS}/:fazendaId`,
          element: <PaginaDaFazenda />,
          children: [
            { index: true, element: <Navigate replace to={ABA_INICIAL} /> },
            { path: 'pastos', element: <TelaPastos /> },
            { path: 'lotacao', element: <TelaLotacao /> },
            { path: 'planejamento-forrageiro', element: <TelaPlanejamentoForrageiro /> },
            { path: 'pan', element: <TelaPan /> },
            { path: 'ajustes-locais', element: <TelaAjustesLocais /> },
            ...ROTAS_DO_CLIENTE,
            { path: 'pastos/:pastoId', element: <TelaPasto /> },
            { path: 'pan/entrega', element: <TelaEntregaDoPan /> },
            { path: CAMINHO_DA_REVISAO, element: <TelaRevisaoDaImportacao /> },
            ...DOCUMENTOS_ENTREGAVEIS.map(({ aba }) => ({
              path: `${aba}/${TRECHO_DA_ENTREGA}/:versao`,
              element: <TelaEntregarDocumento aba={aba} />,
            })),
          ],
        },
        { path: CAMINHO_DOS_PADROES, element: <TelaPadroes /> },
        { path: CAMINHO_DAS_FORRAGEIRAS, element: <TelaForrageiras /> },
        { path: CAMINHO_DOS_PARAMETROS_DE_MANEJO, element: <TelaParametrosDeManejo /> },
        { path: '*', element: <PaginaNaoEncontrada /> },
      ],
    },
  ];
}

function rotasDoInicio(flags: Flags): RouteObject[] {
  if (flags.nucleo === 'ligada') return rotasDoNucleo();
  return [
    { path: '/', element: <Inicio /> },
    { path: '*', element: <PaginaNaoEncontrada /> },
  ];
}

export function montarRotas({ flags, enderecoDoAppAtual }: ConfiguracaoDasRotas): RouteObject[] {
  return [
    { path: CAMINHO_DE_ENTRAR, element: <TelaEntrar enderecoDoAppAtual={enderecoDoAppAtual} /> },
    {
      element: <PortaoDeAcesso enderecoDoAppAtual={enderecoDoAppAtual} />,
      children: [...rotasDoCampo(flags), ...rotasDoInicio(flags)],
    },
  ];
}
