import { Navigate, Outlet, type RouteObject } from 'react-router';
import { PortaoDeAcesso, TelaEntrar, CAMINHO_DE_ENTRAR, CAMINHO_DO_CONSENTIMENTO } from '../funcionalidades/acesso';
import { CAMINHO_DO_CAMPO, rotasDoCampo } from '../funcionalidades/campo';
import { ABA_INICIAL, ContadorDaCarteira, PaginaDaFazenda, ProvedorDaCarteira } from '../funcionalidades/carteira';
import {
  CAMINHO_DA_CARTEIRA,
  CAMINHO_DAS_FAZENDAS,
  CAMINHO_DAS_FORRAGEIRAS,
  CAMINHO_DOS_PADROES,
  CAMINHO_DOS_PARAMETROS_DE_MANEJO,
  CAMINHOS_DA_MAXIMA,
  CascaDoPc,
  PortaoDaCascaDaMaxima,
} from '../funcionalidades/casca';
import { DOCUMENTOS_ENTREGAVEIS, TRECHO_DA_ENTREGA } from '../funcionalidades/entrega';
import { CAMINHO_DA_REVISAO } from '../funcionalidades/revisao-da-importacao';
import { telaComProps, telaSobDemanda } from './telasSobDemanda.ts';
import { rotasPublicasDoAcesso } from './rotasDoAcesso.tsx';
import { rotasDaFazenda, rotasDaMaximaCompleta } from './rotasDaGestao.tsx';
import type { Flags } from './flags';
import { rotasDoCliente } from './rotasDoCliente.tsx';
import { daArea } from './rotasPorPapel.tsx';
import { rotasDoSuporte } from './rotasDoSuporte.tsx';
import { Carregando } from './carregando.tsx';
import { ErroDaRota } from './erroDaRota.tsx';
import { LimiteDeErro } from './limiteDeErro.tsx';
import { Inicio, PaginaNaoEncontrada } from './paginas';

export type ConfiguracaoDasRotas = {
  readonly flags: Flags;
  readonly enderecoDoAppAtual: string;
};

const PASTOS = '/src/funcionalidades/pastos/index.ts';
const PADROES = '/src/funcionalidades/padroes/index.ts';
const REVISAO = '/src/funcionalidades/revisao-da-importacao/telas/TelaRevisaoDaImportacao.tsx';
const ENTREGA = '/src/funcionalidades/entrega/telas/TelaEntregarDocumento.tsx';
const CARTEIRA = '/src/funcionalidades/carteira/telas/TelaCarteira.tsx';

function rotasDaPaginaDaFazenda(): RouteObject[] {
  return [
    { index: true, element: <Navigate replace to={ABA_INICIAL} /> },
    { path: 'pastos', ...telaSobDemanda(PASTOS, 'TelaPastos') },
    { path: 'lotacao', ...telaSobDemanda('/src/funcionalidades/lotacao/index.ts', 'TelaLotacao') },
    {
      path: 'planejamento-forrageiro',
      ...telaSobDemanda('/src/funcionalidades/planejamento/index.ts', 'TelaPlanejamentoForrageiro'),
    },
    { path: 'pan', ...telaSobDemanda('/src/funcionalidades/nutricao-pan/index.ts', 'TelaPan') },
    { path: 'ajustes-locais', ...telaSobDemanda(PADROES, 'TelaAjustesLocais') },
    ...rotasDoCliente(),
    { path: 'pastos/:pastoId', ...telaSobDemanda(PASTOS, 'TelaPasto') },
    { path: CAMINHO_DA_REVISAO, ...telaSobDemanda(REVISAO, 'TelaRevisaoDaImportacao') },
    ...DOCUMENTOS_ENTREGAVEIS.map(({ aba }) => ({
      path: `${aba}/${TRECHO_DA_ENTREGA}/:versao`,
      ...telaComProps(ENTREGA, 'TelaEntregarDocumento', { aba }),
    })),
  ];
}

function paginaDaFazenda(): RouteObject {
  return {
    path: `${CAMINHO_DAS_FAZENDAS}/:fazendaId`,
    element: <PaginaDaFazenda />,
    children: rotasDaPaginaDaFazenda(),
  };
}

function rotasDosPadroesDaCentral(): RouteObject[] {
  return [
    { path: CAMINHO_DOS_PADROES, ...telaSobDemanda(PADROES, 'TelaPadroes') },
    { path: CAMINHO_DAS_FORRAGEIRAS, ...telaSobDemanda(PADROES, 'TelaForrageiras') },
    { path: CAMINHO_DOS_PARAMETROS_DE_MANEJO, ...telaSobDemanda(PADROES, 'TelaParametrosDeManejo') },
  ];
}

function rotasDaRotinaDoNucleo(): RouteObject {
  return daArea('rotina', [
    { path: CAMINHO_DA_CARTEIRA, ...telaSobDemanda(CARTEIRA, 'TelaCarteira') },
    paginaDaFazenda(),
    ...rotasDosPadroesDaCentral(),
  ]);
}

function rotasDaMaxima(): RouteObject[] {
  return [
    ...rotasDaMaximaCompleta(),
    rotasDaRotinaDoNucleo(),
    ...rotasDoSuporte(),
    { path: '*', element: <PaginaNaoEncontrada /> },
  ];
}

function cascaDoPc(variante: 'completo' | 'nucleo', rotas: RouteObject[]): RouteObject {
  return {
    handle: { prancheta: 'S-01' },
    element: (
      <PortaoDaCascaDaMaxima>
        <ProvedorDaCarteira>
          <CascaDoPc contadorDaCarteira={<ContadorDaCarteira />} variante={variante} />
        </ProvedorDaCarteira>
      </PortaoDaCascaDaMaxima>
    ),
    children: rotas,
  };
}

function rotasDaCascaCompleta(): RouteObject[] {
  return [cascaDoPc('completo', rotasDaMaxima())];
}

function rotasDaCascaDoNucleo(): RouteObject[] {
  const rotas = [rotasDaRotinaDoNucleo(), ...rotasDoSuporte(), { path: '*', element: <PaginaNaoEncontrada /> }];
  return [cascaDoPc('nucleo', rotas)];
}

function rotasDoNucleo(flags: Flags): RouteObject[] {
  const completa = flags.centralCompleta === 'ligada';
  return [
    { path: '/', element: <Navigate replace to={completa ? CAMINHOS_DA_MAXIMA.meuDia : CAMINHO_DA_CARTEIRA} /> },
    ...(completa ? rotasDaFazenda(flags.blocoCampo) : []),
    ...(completa ? rotasDaCascaCompleta() : rotasDaCascaDoNucleo()),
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
  return comTelaDeErro([
    {
      element: (
        <LimiteDeErro>
          <Outlet />
        </LimiteDeErro>
      ),
      errorElement: <ErroDaRota />,
      children: [
        ...rotasPublicasDoAcesso(fazendaNaCentral),
        {
          path: CAMINHO_DE_ENTRAR,
          handle: { prancheta: 'T-002' },
          element: <TelaEntrar enderecoDoAppAtual={enderecoDoAppAtual} fazendaNaCentral={fazendaNaCentral} />,
        },
        ...(flags.blocoCampo === 'ligada' ? rotasDoCampo() : []),
        {
          handle: { prancheta: 'T-009' },
          element: (
            <PortaoDeAcesso
              enderecoDoAppAtual={enderecoDoAppAtual}
              fazendaNaCentral={fazendaNaCentral}
              caminhoDoCampo={flags.blocoCampo === 'ligada' ? CAMINHO_DO_CAMPO : undefined}
            />
          ),
          HydrateFallback: Carregando,
          children: [
            {
              path: CAMINHO_DO_CONSENTIMENTO,
              ...telaSobDemanda('/src/funcionalidades/acesso/telas/TelaConsentirAgente.tsx', 'TelaConsentirAgente'),
            },
            ...rotasDoInicio(flags),
          ],
        },
      ],
    },
  ]);
}

const ELEMENTO_DE_ERRO = <ErroDaRota />;

function comTelaDeErro(rotas: ReadonlyArray<RouteObject>): RouteObject[] {
  return rotas.map((rota): RouteObject => {
    const errorElement = rota.errorElement ?? ELEMENTO_DE_ERRO;
    if (rota.index === true) return { ...rota, errorElement };
    return {
      ...rota,
      errorElement,
      ...(rota.children === undefined ? {} : { children: comTelaDeErro(rota.children) }),
    };
  });
}
