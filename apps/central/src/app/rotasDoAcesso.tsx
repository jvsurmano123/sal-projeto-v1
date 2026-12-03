import { Navigate, type RouteObject } from 'react-router';
import {
  CAMINHOS_DA_SENHA,
  CAMINHOS_DE_EXEMPLO_DO_ACESSO as C,
  TelaCadastrarCelular,
  TelaConvite,
  TelaEntrarComCelular,
  TelaEsqueciASenha,
  TelaNovaSenha,
  TelaPedirConvite,
  TelaTermoDeUso,
} from '../funcionalidades/acesso';
import type { EstadoDaFlag } from './flags';

export function rotasPublicasDoAcesso(centralCompleta: EstadoDaFlag): RouteObject[] {
  const senha = [
    { path: CAMINHOS_DA_SENHA.esqueci, element: <TelaEsqueciASenha /> },
    { path: CAMINHOS_DA_SENHA.nova, element: <TelaNovaSenha /> },
  ];
  if (centralCompleta === 'desligada') return senha;
  return [
    ...senha,
    { path: C.celular, element: <TelaEntrarComCelular /> },
    { path: C.cadastrarCelular, element: <TelaCadastrarCelular /> },
    { path: C.convite, element: <TelaPedirConvite /> },
    { path: `${C.convite}/:codigo`, element: <TelaConvite /> },
    { path: C.termo, element: <TelaTermoDeUso /> },
    { path: C.cadastroAntigo, element: <Navigate replace to={C.convite} /> },
  ];
}
