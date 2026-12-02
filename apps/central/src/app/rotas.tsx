import { PortaoDeAcesso, TelaEntrar, CAMINHO_DE_ENTRAR } from '../funcionalidades/acesso';
import type { RouteObject } from 'react-router';
import type { Flags } from './flags';
import { Inicio, InicioDoCampo, PaginaNaoEncontrada } from './paginas';

export type ConfiguracaoDasRotas = {
  readonly flags: Flags;
  readonly enderecoDoAppAtual: string;
};

function rotasDoCampo(flags: Flags): RouteObject[] {
  return flags.blocoCampo === 'ligada' ? [{ path: '/campo', element: <InicioDoCampo /> }] : [];
}

export function montarRotas({ flags, enderecoDoAppAtual }: ConfiguracaoDasRotas): RouteObject[] {
  return [
    { path: CAMINHO_DE_ENTRAR, element: <TelaEntrar enderecoDoAppAtual={enderecoDoAppAtual} /> },
    {
      element: <PortaoDeAcesso enderecoDoAppAtual={enderecoDoAppAtual} />,
      children: [
        { path: '/', element: <Inicio /> },
        ...rotasDoCampo(flags),
        { path: '*', element: <PaginaNaoEncontrada /> },
      ],
    },
  ];
}
