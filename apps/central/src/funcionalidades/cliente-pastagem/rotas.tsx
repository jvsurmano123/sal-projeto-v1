import type { RouteObject } from 'react-router';
import { TelaAnalise } from './telas/TelaAnalise.tsx';
import { TelaAreasEChuva } from './telas/TelaAreasEChuva.tsx';
import { TelaMapa } from './telas/TelaMapa.tsx';
import { TelaTratos } from './telas/TelaTratos.tsx';

export const ROTAS_DE_PASTAGEM: RouteObject[] = [
  { path: 'mapa', element: <TelaMapa /> },
  { path: 'tratos', element: <TelaTratos /> },
  { path: 'areas-e-chuva', element: <TelaAreasEChuva /> },
  { path: 'analise-de-pastagens', element: <TelaAnalise /> },
];
