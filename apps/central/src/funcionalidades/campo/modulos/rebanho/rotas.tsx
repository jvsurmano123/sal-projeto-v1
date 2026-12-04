import type { RouteObject } from 'react-router';
import { TelaCompraVendaAbate } from './TelaCompraVendaAbate.tsx';
import { TelaDesmama } from './TelaDesmama.tsx';
import { TelaMorte } from './TelaMorte.tsx';
import { TelaNascimento } from './TelaNascimento.tsx';
import { TelaPesagem } from './TelaPesagem.tsx';
import { TelaRebanho } from './TelaRebanho.tsx';
import { TelaAprovarAlocacao } from './transferencia/TelaAprovarAlocacao.tsx';
import { TelaTransferencia } from './transferencia/TelaTransferencia.tsx';

export const rotasDoRebanho: RouteObject[] = [
  { path: 'rebanho', element: <TelaRebanho /> },
  { path: 'rebanho/nascimento', element: <TelaNascimento /> },
  { path: 'rebanho/morte', element: <TelaMorte /> },
  { path: 'rebanho/transferencia', element: <TelaTransferencia /> },
  { path: 'rebanho/transferencias', element: <TelaAprovarAlocacao /> },
  { path: 'rebanho/pesagem', element: <TelaPesagem /> },
  { path: 'rebanho/compra-venda-abate', element: <TelaCompraVendaAbate /> },
  { path: 'rebanho/desmama', element: <TelaDesmama /> },
];
