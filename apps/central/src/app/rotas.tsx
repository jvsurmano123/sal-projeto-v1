import { Navigate, type RouteObject } from 'react-router';
import { PortaoDeAcesso, TelaEntrar, CAMINHO_DE_ENTRAR } from '../funcionalidades/acesso';
import {
  ABA_INICIAL,
  ABAS_DO_NUCLEO,
  AbaDaFazenda,
  ContadorDaCarteira,
  PaginaDaFazenda,
  ProvedorDaCarteira,
  TelaCarteira,
} from '../funcionalidades/carteira';
import { CAMINHO_DA_CARTEIRA, CAMINHO_DAS_FAZENDAS, CAMINHO_DOS_PADROES, CascaDoPc } from '../funcionalidades/casca';
import { DOCUMENTOS_ENTREGAVEIS, TelaEntregarDocumento, TRECHO_DA_ENTREGA } from '../funcionalidades/entrega';
import { TelaPadroes } from '../funcionalidades/padroes';
import type { Flags } from './flags';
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
            ...ABAS_DO_NUCLEO.map((aba) => ({ path: aba.id, element: <AbaDaFazenda aba={aba.id} /> })),
            ...DOCUMENTOS_ENTREGAVEIS.map(({ aba }) => ({
              path: `${aba}/${TRECHO_DA_ENTREGA}/:versao`,
              element: <TelaEntregarDocumento aba={aba} />,
            })),
          ],
        },
        { path: CAMINHO_DOS_PADROES, element: <TelaPadroes /> },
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
