import type { RouteObject } from 'react-router';
import { TelaConfinamento } from './telas/TelaConfinamento.tsx';
import { TelaDietaPlanejada } from './telas/TelaDietaPlanejada.tsx';
import { TelaFechamento } from './telas/TelaFechamento.tsx';
import { TelaFormulas } from './telas/TelaFormulas.tsx';

export const ROTAS_DE_NUTRICAO: RouteObject[] = [
  { path: 'fechamento-de-consumo', element: <TelaFechamento /> },
  { path: 'formulas', element: <TelaFormulas /> },
  { path: 'dieta-planejada', element: <TelaDietaPlanejada /> },
  { path: 'confinamento', element: <TelaConfinamento /> },
];
