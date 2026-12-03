import type { RouteObject } from 'react-router';
import { TelaProjecao } from './telas/TelaProjecao.tsx';
import { TelaSaldos } from './telas/TelaSaldos.tsx';
import { TelaTabelaDePrecos } from './telas/TelaTabelaDePrecos.tsx';

export const ROTAS_DE_ESTOQUE: RouteObject[] = [
  { path: 'saldos', element: <TelaSaldos /> },
  { path: 'projecao-de-insumos', element: <TelaProjecao /> },
  { path: 'tabela-de-precos', element: <TelaTabelaDePrecos /> },
];
