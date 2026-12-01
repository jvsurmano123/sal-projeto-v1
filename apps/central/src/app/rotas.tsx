import type { RouteObject } from 'react-router';
import type { Flags } from './flags';
import { Inicio, InicioDoCampo, PaginaNaoEncontrada } from './paginas';

function rotasDoCampo(flags: Flags): RouteObject[] {
  return flags.blocoCampo === 'ligada' ? [{ path: '/campo', element: <InicioDoCampo /> }] : [];
}

export function montarRotas(flags: Flags): RouteObject[] {
  return [{ path: '/', element: <Inicio /> }, ...rotasDoCampo(flags), { path: '*', element: <PaginaNaoEncontrada /> }];
}
