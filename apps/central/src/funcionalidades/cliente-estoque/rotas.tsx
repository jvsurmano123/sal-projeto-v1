import type { RouteObject } from 'react-router';
import { telaSobDemanda } from '../../app/telasSobDemanda.ts';

const BASE = '/src/funcionalidades/cliente-estoque/telas';

export function rotasDeEstoque(): RouteObject[] {
  return [
    { path: 'saldos', ...telaSobDemanda(`${BASE}/TelaSaldos.tsx`, 'TelaSaldos') },
    { path: 'projecao-de-insumos', ...telaSobDemanda(`${BASE}/TelaProjecao.tsx`, 'TelaProjecao') },
    { path: 'tabela-de-precos', ...telaSobDemanda(`${BASE}/TelaTabelaDePrecos.tsx`, 'TelaTabelaDePrecos') },
  ];
}
