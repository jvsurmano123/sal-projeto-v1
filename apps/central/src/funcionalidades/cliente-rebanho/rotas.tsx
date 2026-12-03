import type { RouteObject } from 'react-router';
import { TelaComprasEVendas } from './telas/TelaComprasEVendas.tsx';
import { TelaDoLote } from './telas/TelaDoLote.tsx';
import { TelaHistoricos } from './telas/TelaHistoricos.tsx';
import { TelaLotes } from './telas/TelaLotes.tsx';
import { TelaLotesEmMassa } from './telas/TelaLotesEmMassa.tsx';
import { TelaLotesEncerrados } from './telas/TelaLotesEncerrados.tsx';
import { TelaProjecao } from './telas/TelaProjecao.tsx';

export const ROTAS_DE_REBANHO: RouteObject[] = [
  { path: 'lotes', element: <TelaLotes /> },
  { path: 'lotes/:loteId', element: <TelaDoLote /> },
  { path: 'projecao-de-rebanho', element: <TelaProjecao /> },
  { path: 'lotes-encerrados', element: <TelaLotesEncerrados /> },
  { path: 'lotes-em-massa', element: <TelaLotesEmMassa /> },
  { path: 'historicos-do-rebanho', element: <TelaHistoricos /> },
  { path: 'compras-e-vendas', element: <TelaComprasEVendas /> },
];
