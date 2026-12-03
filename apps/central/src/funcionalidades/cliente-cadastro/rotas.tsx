import type { RouteObject } from 'react-router';
import { TelaConfiguracoes } from './telas/TelaConfiguracoes.tsx';
import { TelaContrato } from './telas/TelaContrato.tsx';
import { TelaEstrutura } from './telas/TelaEstrutura.tsx';
import { TelaImportarPastos } from './telas/TelaImportarPastos.tsx';

export const ROTAS_DE_CADASTRO: RouteObject[] = [
  { path: 'estrutura', element: <TelaEstrutura /> },
  { path: 'contrato', element: <TelaContrato /> },
  { path: 'importar-pastos', element: <TelaImportarPastos /> },
  { path: 'configuracoes', element: <TelaConfiguracoes /> },
];
