import type { RouteObject } from 'react-router';
import { rotasDaGestaoRegional } from './rotasDaGestaoRegional.tsx';
import { rotasDoConsultor } from './rotasDoConsultor.tsx';
import { rotasDosPadroes } from './rotasDosPadroes.tsx';

export { rotasDaFazenda } from './rotasDaFazenda.tsx';

export function rotasDaMaximaCompleta(): RouteObject[] {
  return [...rotasDoConsultor(), ...rotasDaGestaoRegional(), ...rotasDosPadroes()];
}
