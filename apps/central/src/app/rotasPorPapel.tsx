import type { RouteObject } from 'react-router';
import type { AreaDaFazenda, AreaDaMaxima } from '@central/dominio';
import type { ReactNode } from 'react';
import { PortaoDaArea, PortaoDaFazenda } from '../funcionalidades/casca';

export function daArea(area: AreaDaMaxima, rotas: Readonly<Record<string, ReactNode>>): RouteObject[] {
  return Object.entries(rotas).map(([path, tela]) => ({
    path,
    element: <PortaoDaArea area={area}>{tela}</PortaoDaArea>,
  }));
}

export function daFazenda(area: AreaDaFazenda, rotas: Readonly<Record<string, ReactNode>>): RouteObject[] {
  return Object.entries(rotas).map(([path, tela]) => ({
    path,
    element: <PortaoDaFazenda area={area}>{tela}</PortaoDaFazenda>,
  }));
}
