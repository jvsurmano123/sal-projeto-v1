import { Navigate, type RouteObject } from 'react-router';
import {
  CAMINHOS_DE_EXEMPLO_DO_ACESSO as C,
  TelaCadastrarCelular,
  TelaConvite,
  TelaEntrarComCelular,
  TelaPedirConvite,
  TelaTermoDeUso,
} from '../funcionalidades/acesso';
import type { EstadoDaFlag } from './flags';

export function rotasPublicasDoAcesso(centralCompleta: EstadoDaFlag): RouteObject[] {
  if (centralCompleta === 'desligada') return [];
  return [
    { path: C.celular, element: <TelaEntrarComCelular /> },
    { path: C.cadastrarCelular, element: <TelaCadastrarCelular /> },
    { path: C.convite, element: <TelaPedirConvite /> },
    { path: `${C.convite}/:codigo`, element: <TelaConvite /> },
    { path: C.termo, element: <TelaTermoDeUso /> },
    { path: C.cadastroAntigo, element: <Navigate replace to={C.convite} /> },
  ];
}
