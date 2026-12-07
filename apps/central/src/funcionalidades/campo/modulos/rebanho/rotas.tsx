import type { RouteObject } from 'react-router';
import { telaSobDemanda } from '../../../../app/telasSobDemanda.ts';

const BASE = '/src/funcionalidades/campo/modulos/rebanho';

export function rotasDoRebanho(): RouteObject[] {
  return [
    { path: 'rebanho', ...telaSobDemanda(`${BASE}/TelaRebanho.tsx`, 'TelaRebanho') },
    { path: 'rebanho/nascimento', ...telaSobDemanda(`${BASE}/TelaNascimento.tsx`, 'TelaNascimento') },
    { path: 'rebanho/morte', ...telaSobDemanda(`${BASE}/TelaMorte.tsx`, 'TelaMorte') },
    {
      path: 'rebanho/transferencia',
      ...telaSobDemanda(`${BASE}/transferencia/TelaTransferencia.tsx`, 'TelaTransferencia'),
    },
    {
      path: 'rebanho/transferencias',
      ...telaSobDemanda(`${BASE}/transferencia/TelaAprovarAlocacao.tsx`, 'TelaAprovarAlocacao'),
    },
    { path: 'rebanho/pesagem', ...telaSobDemanda(`${BASE}/TelaPesagem.tsx`, 'TelaPesagem') },
    {
      path: 'rebanho/compra-venda-abate',
      ...telaSobDemanda(`${BASE}/TelaCompraVendaAbate.tsx`, 'TelaCompraVendaAbate'),
    },
    { path: 'rebanho/desmama', ...telaSobDemanda(`${BASE}/TelaDesmama.tsx`, 'TelaDesmama') },
  ];
}
