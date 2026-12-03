import type { RouteObject } from 'react-router';
import { TelaBatida } from './TelaBatida.tsx';
import { TelaListaDeCochos } from './TelaListaDeCochos.tsx';
import { TelaLancarDistribuicao } from './TelaLancarDistribuicao.tsx';
import { TelaRetroativo } from './TelaRetroativo.tsx';
import { TelaRotaDoDia } from './TelaRotaDoDia.tsx';

export const rotasDoDistribuicao: RouteObject[] = [
  { path: 'distribuicao', element: <TelaListaDeCochos /> },
  { path: 'distribuicao/rota', element: <TelaRotaDoDia /> },
  { path: 'distribuicao/retroativo', element: <TelaRetroativo /> },
  { path: 'distribuicao/:cochoId', element: <TelaLancarDistribuicao /> },
  { path: 'batida', element: <TelaBatida /> },
];
