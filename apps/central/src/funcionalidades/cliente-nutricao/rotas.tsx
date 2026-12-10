import type { RouteObject } from 'react-router';
import { telaSobDemanda } from '../../app/telasSobDemanda.ts';

const BASE = '/src/funcionalidades/cliente-nutricao/telas';

export function rotasDeNutricao(): RouteObject[] {
  return [
    { path: 'fechamento-de-consumo', ...telaSobDemanda(`${BASE}/TelaFechamento.tsx`, 'TelaFechamento') },
    { path: 'formulas', ...telaSobDemanda(`${BASE}/TelaFormulas.tsx`, 'TelaFormulas') },
    { path: 'dieta-planejada', ...telaSobDemanda(`${BASE}/TelaDietaPlanejada.tsx`, 'TelaDietaPlanejada') },
    { path: 'confinamento', ...telaSobDemanda(`${BASE}/TelaConfinamento.tsx`, 'TelaConfinamento') },
  ];
}
