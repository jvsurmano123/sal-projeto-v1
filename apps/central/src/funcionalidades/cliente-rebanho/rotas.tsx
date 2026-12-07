import type { RouteObject } from 'react-router';
import { telaSobDemanda } from '../../app/telasSobDemanda.ts';

const BASE = '/src/funcionalidades/cliente-rebanho/telas';

export function rotasDeRebanho(): RouteObject[] {
  return [
    { path: 'lotes', ...telaSobDemanda(`${BASE}/TelaLotes.tsx`, 'TelaLotes') },
    { path: 'lotes/:loteId', ...telaSobDemanda(`${BASE}/TelaDoLote.tsx`, 'TelaDoLote') },
    { path: 'projecao-de-rebanho', ...telaSobDemanda(`${BASE}/TelaProjecao.tsx`, 'TelaProjecao') },
    { path: 'lotes-encerrados', ...telaSobDemanda(`${BASE}/TelaLotesEncerrados.tsx`, 'TelaLotesEncerrados') },
    { path: 'lotes-em-massa', ...telaSobDemanda(`${BASE}/TelaLotesEmMassa.tsx`, 'TelaLotesEmMassa') },
    { path: 'historicos-do-rebanho', ...telaSobDemanda(`${BASE}/TelaHistoricos.tsx`, 'TelaHistoricos') },
    { path: 'compras-e-vendas', ...telaSobDemanda(`${BASE}/TelaComprasEVendas.tsx`, 'TelaComprasEVendas') },
  ];
}
