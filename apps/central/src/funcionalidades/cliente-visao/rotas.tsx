import type { RouteObject } from 'react-router';
import { TelaLinhaDoTempo } from './telas/TelaLinhaDoTempo.tsx';
import { TelaPbc } from './telas/TelaPbc.tsx';

export const ROTAS_DE_VISAO: RouteObject[] = [
  { path: 'pbc', element: <TelaPbc /> },
  { path: 'linha-do-tempo', element: <TelaLinhaDoTempo /> },
];
