import type { RouteObject } from 'react-router';
import { TelaAcoes } from './telas/TelaAcoes.tsx';
import { TelaAlertas } from './telas/TelaAlertas.tsx';
import { TelaDistribuicoes } from './telas/TelaDistribuicoes.tsx';
import { TelaRevisoes } from './telas/TelaRevisoes.tsx';
import { TelaSugestoes } from './telas/TelaSugestoes.tsx';
import { TelaVisitas } from './telas/TelaVisitas.tsx';

export const ROTAS_DE_ROTINA: RouteObject[] = [
  { path: 'visitas', element: <TelaVisitas /> },
  { path: 'acoes', element: <TelaAcoes /> },
  { path: 'alertas', element: <TelaAlertas /> },
  { path: 'revisoes', element: <TelaRevisoes /> },
  { path: 'sugestoes', element: <TelaSugestoes /> },
  { path: 'distribuicoes', element: <TelaDistribuicoes /> },
];
