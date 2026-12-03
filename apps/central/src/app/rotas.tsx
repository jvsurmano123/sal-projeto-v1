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
  CAMINHOS_DA_MAXIMA,
  CascaDoPc,
  PortaoDaArea,
} from '../funcionalidades/casca';
import { TelaLotacao } from '../funcionalidades/lotacao/index.ts';
import { TelaEntregaDoPan, TelaPan } from '../funcionalidades/nutricao-pan/index.ts';
import { TelaAjustesLocais, TelaForrageiras, TelaPadroes, TelaParametrosDeManejo } from '../funcionalidades/padroes';
import { TelaPlanejamentoForrageiro } from '../funcionalidades/planejamento/index.ts';
import { DOCUMENTOS_ENTREGAVEIS, TelaEntregarDocumento, TRECHO_DA_ENTREGA } from '../funcionalidades/entrega';
import { TelaPasto, TelaPastos } from '../funcionalidades/pastos';
import { CAMINHO_DA_REVISAO, TelaRevisaoDaImportacao } from '../funcionalidades/revisao-da-importacao';
import { rotasPublicasDoAcesso } from './rotasDoAcesso.tsx';
import { rotasDaFazenda, rotasDaMaximaCompleta } from './rotasDaGestao.tsx';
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

function rotasDoNucleo(flags: Flags): RouteObject[] {
  const completa = flags.centralCompleta === 'ligada';
  return [
    { path: '/', element: <Navigate replace to={completa ? CAMINHOS_DA_MAXIMA.meuDia : CAMINHO_DA_CARTEIRA} /> },
    ...(completa ? rotasDaFazenda() : []),
    {
      element: (
        <PortaoDaArea area="rotina">
          <ProvedorDaCarteira>
            <CascaDoPc contadorDaCarteira={<ContadorDaCarteira />} variante={completa ? 'completo' : 'nucleo'} />
          </ProvedorDaCarteira>
        </PortaoDaArea>
      ),
      children: [
        ...(completa ? rotasDaMaximaCompleta() : []),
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
  if (flags.nucleo === 'ligada') return rotasDoNucleo(flags);
  return [
    { path: '/', element: <Inicio /> },
    { path: '*', element: <PaginaNaoEncontrada /> },
  ];
}

export function montarRotas({ flags, enderecoDoAppAtual }: ConfiguracaoDasRotas): RouteObject[] {
  const fazendaNaCentral = flags.centralCompleta ?? 'desligada';
  return [
    ...rotasPublicasDoAcesso(fazendaNaCentral),
    {
      path: CAMINHO_DE_ENTRAR,
      element: <TelaEntrar enderecoDoAppAtual={enderecoDoAppAtual} fazendaNaCentral={fazendaNaCentral} />,
    },
    {
      element: <PortaoDeAcesso enderecoDoAppAtual={enderecoDoAppAtual} fazendaNaCentral={fazendaNaCentral} />,
      children: [...rotasDoCampo(flags), ...rotasDoInicio(flags)],
    },
  ];
}
