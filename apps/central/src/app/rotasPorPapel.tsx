import type { RouteObject } from 'react-router';
import type { AreaDaFazenda, AreaDaMaxima } from '@central/dominio';
import { PortaoDaArea, PortaoDaFazenda } from '../funcionalidades/casca';

export function daArea(area: AreaDaMaxima, rotas: RouteObject[]): RouteObject {
  return { element: <PortaoDaArea area={area} />, children: rotas };
}

export function daFazenda(area: AreaDaFazenda, rotas: RouteObject[]): RouteObject {
  return { element: <PortaoDaFazenda area={area} />, children: rotas };
}
