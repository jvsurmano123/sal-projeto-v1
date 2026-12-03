import type { RouteObject } from 'react-router';
import { TelaCalendarioSanitario } from './telas/TelaCalendarioSanitario.tsx';
import { TelaMetas } from './telas/TelaMetas.tsx';
import { TelaPlanoTatico } from './telas/TelaPlanoTatico.tsx';

export const ROTAS_DE_PLANOS: RouteObject[] = [
  { path: 'plano-tatico', element: <TelaPlanoTatico /> },
  { path: 'calendario-sanitario', element: <TelaCalendarioSanitario /> },
  { path: 'metas', element: <TelaMetas /> },
];
