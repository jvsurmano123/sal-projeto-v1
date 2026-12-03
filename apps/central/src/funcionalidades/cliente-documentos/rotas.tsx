import type { RouteObject } from 'react-router';
import { TelaCofre } from './telas/TelaCofre.tsx';
import { TelaDossie } from './telas/TelaDossie.tsx';
import { TelaEntregas } from './telas/TelaEntregas.tsx';
import { TelaRetrospectiva } from './telas/TelaRetrospectiva.tsx';

export const ROTAS_DE_DOCUMENTOS: RouteObject[] = [
  { path: 'entregas', element: <TelaEntregas /> },
  { path: 'cofre', element: <TelaCofre /> },
  { path: 'dossie', element: <TelaDossie /> },
  { path: 'retrospectiva', element: <TelaRetrospectiva /> },
];
