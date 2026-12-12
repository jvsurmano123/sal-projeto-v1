import { Navigate, type RouteObject } from 'react-router';
import { CAMINHOS_DA_SENHA, CAMINHOS_DE_EXEMPLO_DO_ACESSO as C } from '../funcionalidades/acesso';
import type { EstadoDaFlag } from './flags';
import { telaSobDemanda } from './telasSobDemanda.ts';

const TELAS = '/src/funcionalidades/acesso/telas';
const SENHA = `${TELAS}/TelaRecuperarSenha.tsx`;
const CELULAR = `${TELAS}/TelaEntrarComCelular.tsx`;
const CONVITE = `${TELAS}/TelaConvite.tsx`;

export function rotasPublicasDoAcesso(centralCompleta: EstadoDaFlag): RouteObject[] {
  const senha = [
    { path: CAMINHOS_DA_SENHA.esqueci, ...telaSobDemanda(SENHA, 'TelaEsqueciASenha') },
    { path: CAMINHOS_DA_SENHA.nova, ...telaSobDemanda(SENHA, 'TelaNovaSenha') },
  ];
  if (centralCompleta === 'desligada') return senha;
  return [
    ...senha,
    { path: C.celular, ...telaSobDemanda(CELULAR, 'TelaEntrarComCelular') },
    { path: C.cadastrarCelular, ...telaSobDemanda(CELULAR, 'TelaCadastrarCelular') },
    { path: C.convite, ...telaSobDemanda(CONVITE, 'TelaPedirConvite') },
    { path: `${C.convite}/:codigo`, ...telaSobDemanda(CONVITE, 'TelaConvite') },
    { path: C.termo, ...telaSobDemanda(`${TELAS}/TelaTermoDeUso.tsx`, 'TelaTermoDeUso') },
    { path: C.cadastroAntigo, element: <Navigate replace to={C.convite} /> },
  ];
}
